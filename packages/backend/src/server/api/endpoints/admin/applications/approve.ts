/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { UserProfilesRepository, UsersRepository } from '@/models/_.js';
import { ModerationLogService } from '@/core/ModerationLogService.js';
import { EmailService } from '@/core/email/EmailService.js';
import { UserService } from '@/core/UserService.js';
import { ApiError } from '@/server/api/error.js';

export const meta = {
	tags: ['admin'],

	requireCredential: true,
	requireModerator: true,
	secure: true,
	kind: 'write:admin:user-applications',
	res: { type: 'object', properties: {}, required: [] },
	errors: {
		notFound: {
			message: 'Application not found.',
			code: 'NOT_FOUND',
			id: '5dba4ff6-ebb4-4951-b5d0-3f287300a9ca',
		},
		notPending: {
			message: 'Application is not pending.',
			code: 'NOT_PENDING',
			id: '197b5ac0-d276-441c-a008-889f77321f93',
		},
	},
} as const;

export const paramDef = {
	type: 'object',
	properties: {
		applicationId: { type: 'string', format: 'misskey:id' },
	},
	required: ['applicationId'],
} as const;

@Injectable()
export default class extends Endpoint<typeof meta, typeof paramDef> { // eslint-disable-line import/no-default-export
	constructor(
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.userProfilesRepository)
		private userProfilesRepository: UserProfilesRepository,

		private moderationLogService: ModerationLogService,
		private emailService: EmailService,
		private userService: UserService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const user = await this.usersRepository.findOneBy({
				id: ps.applicationId,
				host: IsNull(),
			});
			if (user == null || user.isDeleted) {
				throw new ApiError(meta.errors.notFound);
			}

			// approved=false を条件にした原子的な更新で、却下との競合を防ぐ
			const result = await this.usersRepository.update(
				{ id: user.id, approved: false, isDeleted: false },
				{ approved: true, isExplorable: true },
			);
			if (result.affected === 0) {
				throw new ApiError(meta.errors.notPending);
			}

			this.moderationLogService.log(me, 'approveUserApplication', { applicationId: user.id, userId: user.id });
			this.userService.notifySystemWebhook(user, 'userCreated');

			const profile = await this.userProfilesRepository.findOneBy({ userId: user.id });
			if (profile?.email) {
				// 承認通知のみ。emailVerified はメール確認とは別軸なので変更しない
				this.emailService.sendEmail(profile.email, 'Account Approved',
					'Your account has been approved!<br>Have fun socializing!',
					'Your account has been approved! Have fun socializing!');
			}

			return {};
		});
	}
}
