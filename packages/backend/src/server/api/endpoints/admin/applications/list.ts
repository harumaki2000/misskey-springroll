/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { UserProfilesRepository, UsersRepository } from '@/models/_.js';
import { IdService } from '@/core/IdService.js';

export const meta = {
	tags: ['admin'],
	requireCredential: true,
	requireModerator: true,
	secure: true,
	kind: 'read:admin:user-applications',
	res: {
		type: 'array',
		items: {
			type: 'object',
			properties: {
				id: { type: 'string' },
				createdAt: { type: 'string', format: 'date-time' },
				username: { type: 'string' },
				email: { type: 'string', nullable: true },
				reason: { type: 'string', nullable: true },
				state: { type: 'string' },
				reviewedAt: { type: 'string', format: 'date-time', nullable: true },
				reviewedBy: { type: 'object', nullable: true, ref: 'UserLite' },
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
export default class extends Endpoint<typeof meta, typeof paramDef> {
	constructor(
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.userProfilesRepository)
		private userProfilesRepository: UserProfilesRepository,

		private idService: IdService,
	) {
		super(meta, paramDef, async (ps, me) => {
			// アカウント先行方式では、承認待ち = approved=false のローカルユーザー。
			// 承認済み・却下済みの一覧は持たないため、pending以外は空を返す。
			if (ps.state !== 'pending' && ps.state !== 'all') {
				return [];
			}

			const users = await this.usersRepository.find({
				where: {
					approved: false,
					host: IsNull(),
					isDeleted: false,
				},
				order: {
					id: ps.sort === '+createdAt' ? 'ASC' : 'DESC',
				},
				take: ps.limit,
				skip: ps.offset,
			});

			const profiles = users.length > 0
				? await this.userProfilesRepository.findBy(users.map(u => ({ userId: u.id })))
				: [];
			const emailByUserId = new Map(profiles.map(p => [p.userId, p.email]));

			return users.map(user => ({
				id: user.id,
				createdAt: this.idService.parse(user.id).date.toISOString(),
				username: user.username,
				email: emailByUserId.get(user.id) ?? null,
				reason: user.signupReason,
				state: 'pending',
				reviewedAt: null,
				reviewedBy: null,
			}));
		});
	}
}
