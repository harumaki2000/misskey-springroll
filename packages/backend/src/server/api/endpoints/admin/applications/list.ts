/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull, Not } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { ModerationLogsRepository, UserProfilesRepository, UsersRepository } from '@/models/_.js';
import { IdService } from '@/core/IdService.js';
import { UserEntityService } from '@/core/entities/UserEntityService.js';

export const meta = {
	tags: ['admin'],

	requireCredential: true,
	requireModerator: true,
	secure: true,
	kind: 'read:admin:user-applications',

	res: {
		type: 'array',
		optional: false, nullable: false,
		items: {
			type: 'object',
			optional: false, nullable: false,
			properties: {
				id: {
					type: 'string',
					optional: false, nullable: false,
					format: 'id',
					example: 'xxxxxxxxxx',
				},
				createdAt: {
					type: 'string',
					optional: false, nullable: false,
					format: 'date-time',
				},
				username: {
					type: 'string',
					optional: false, nullable: false,
				},
				email: {
					type: 'string',
					optional: false, nullable: true,
				},
				reason: {
					type: 'string',
					optional: false, nullable: true,
				},
				state: {
					type: 'string',
					optional: false, nullable: false,
					enum: ['pending', 'approved', 'rejected'],
				},
				reviewedAt: {
					type: 'string',
					optional: false, nullable: true,
					format: 'date-time',
				},
				reviewedBy: {
					type: 'object',
					optional: false, nullable: true,
					ref: 'UserLite',
				},
			},
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		limit: { type: 'integer', minimum: 1, maximum: 100, default: 30 },
		offset: { type: 'integer', default: 0 },
		sort: { type: 'string', enum: ['+createdAt', '-createdAt'], default: '-createdAt' },
		state: { type: 'string', enum: ['pending', 'approved', 'rejected', 'all'], default: 'pending' },
	},
	required: [],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.userProfilesRepository)
		private userProfilesRepository: UserProfilesRepository,

		@Inject(DI.moderationLogsRepository)
		private moderationLogsRepository: ModerationLogsRepository,

		private userEntityService: UserEntityService,
		private idService: IdService,
	) {
		super(meta, paramDef, async (ps) => {
			const order = ps.sort === '+createdAt' ? 'ASC' : 'DESC';

			const packReviewer = async (userId: string | null | undefined) => {
				if (userId == null) return null;
				try {
					return await this.userEntityService.pack(userId, null, { schema: 'UserLite' });
				} catch {
					return null;
				}
			};

			// アカウント先行方式: 承認待ち = approved=false、承認済み = 申請理由を持つ approved=true のローカルユーザー
			const fetchUsers = async (state: 'pending' | 'approved', take: number, skip: number) => {
				const users = await this.usersRepository.find({
					where: state === 'pending'
						? { approved: false, host: IsNull(), isDeleted: false }
						: { approved: true, host: IsNull(), isDeleted: false, signupReason: Not(IsNull()) },
					order: { id: order },
					take,
					skip,
				});
				if (users.length === 0) return [];

				const profiles = await this.userProfilesRepository.findBy(users.map(u => ({ userId: u.id })));
				const emailByUserId = new Map(profiles.map(p => [p.userId, p.email]));

				// 承認済みはモデレーションログから審査者・審査日時を引く
				const logByApplicationId = new Map<string, { id: string, userId: string }>();
				if (state === 'approved') {
					const logs = await this.moderationLogsRepository.createQueryBuilder('log')
						.where('log.type = :type', { type: 'approveUserApplication' })
						.andWhere('log.info->>\'applicationId\' IN (:...ids)', { ids: users.map(u => u.id) })
						.orderBy('log.id', 'DESC')
						.getMany();
					for (const log of logs) {
						const applicationId = log.info.applicationId as string;
						if (!logByApplicationId.has(applicationId)) {
							logByApplicationId.set(applicationId, log);
						}
					}
				}

				return await Promise.all(users.map(async user => {
					const log = logByApplicationId.get(user.id);
					return {
						id: user.id,
						createdAt: this.idService.parse(user.id).date.toISOString(),
						username: user.username,
						email: emailByUserId.get(user.id) ?? null,
						reason: user.signupReason,
						state,
						reviewedAt: log ? this.idService.parse(log.id).date.toISOString() : null,
						reviewedBy: log ? await packReviewer(log.userId) : null,
					};
				}));
			};

			// 却下済みはアカウントが削除されるため、モデレーションログから復元する
			// （username等をログに残す前の却下は applicationId のみ表示される）
			const fetchRejected = async (take: number, skip: number) => {
				const logs = await this.moderationLogsRepository.find({
					where: { type: 'rejectUserApplication' },
					order: { id: order },
					take,
					skip,
				});
				return await Promise.all(logs.map(async log => {
					const applicationId = (log.info.applicationId as string | undefined) ?? log.id;
					let createdAt: string;
					try {
						createdAt = this.idService.parse(applicationId).date.toISOString();
					} catch {
						createdAt = this.idService.parse(log.id).date.toISOString();
					}
					return {
						id: applicationId,
						createdAt,
						username: (log.info.username as string | undefined) ?? applicationId,
						email: (log.info.email as string | null | undefined) ?? null,
						reason: (log.info.reason as string | null | undefined) ?? null,
						state: 'rejected' as const,
						reviewedAt: this.idService.parse(log.id).date.toISOString(),
						reviewedBy: await packReviewer(log.userId),
					};
				}));
			};

			if (ps.state === 'pending' || ps.state === 'approved') {
				return await fetchUsers(ps.state, ps.limit, ps.offset);
			}
			if (ps.state === 'rejected') {
				return await fetchRejected(ps.limit, ps.offset);
			}

			// all: 各状態を offset+limit 件まで取ってマージし、作成日時順に並べ替える
			const take = ps.offset + ps.limit;
			const [pending, approved, rejected] = await Promise.all([
				fetchUsers('pending', take, 0),
				fetchUsers('approved', take, 0),
				fetchRejected(take, 0),
			]);
			const merged = [...pending, ...approved, ...rejected].sort((a, b) => {
				const cmp = a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : (a.id < b.id ? -1 : 1);
				return order === 'ASC' ? cmp : -cmp;
			});
			return merged.slice(ps.offset, ps.offset + ps.limit);
		});
	}
}
