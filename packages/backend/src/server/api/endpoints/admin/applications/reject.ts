/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { Endpoint } from '@/server/api/endpoint-base.js';
import { DI } from '@/di-symbols.js';
import type { MiMeta, UsedUsernamesRepository, UserProfilesRepository, UsersRepository } from '@/models/_.js';
import { ModerationLogService } from '@/core/ModerationLogService.js';
import { EmailService } from '@/core/email/EmailService.js';
import { DeleteAccountService } from '@/core/DeleteAccountService.js';
import { RoleService } from '@/core/RoleService.js';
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
			id: 'be3a2235-955c-479e-9292-835e0b97a433',
		},
		notPending: {
			message: 'Application is not pending.',
			code: 'NOT_PENDING',
			id: '6570f3c7-6459-4a60-bf81-f2b46d82870b',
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
		@Inject(DI.meta)
		private instanceMeta: MiMeta,

		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.userProfilesRepository)
		private userProfilesRepository: UserProfilesRepository,

		@Inject(DI.usedUsernamesRepository)
		private usedUsernamesRepository: UsedUsernamesRepository,

		private moderationLogService: ModerationLogService,
		private emailService: EmailService,
		private deleteAccountService: DeleteAccountService,
		private roleService: RoleService,
	) {
		super(meta, paramDef, async (ps, me) => {
			const user = await this.usersRepository.findOneBy({
				id: ps.applicationId,
				host: IsNull(),
			});
			if (user == null || user.isDeleted) {
				throw new ApiError(meta.errors.notFound);
			}
			if (user.approved || !this.instanceMeta.requireApplicationForSignup) {
				throw new ApiError(meta.errors.notPending);
			}
			if (await this.roleService.isModerator(user)) {
				throw new ApiError(meta.errors.notPending);
			}

			const profile = await this.userProfilesRepository.findOneBy({ userId: user.id });
			const email = profile?.email ?? null;

			// 承認との競合を防ぐため、先に削除中として確保する
			const claim = await this.usersRepository.update(
				{ id: user.id, approved: false, isDeleted: false },
				{ isDeleted: true },
			);
			if (claim.affected === 0) {
				throw new ApiError(meta.errors.notPending);
			}

			try {
				await this.deleteAccountService.deleteAccount(user);
			} catch (err) {
				await this.usersRepository.update({ id: user.id }, { isDeleted: false });
				throw err;
			}
			// usernameを解放して再申請できるようにする
			await this.usedUsernamesRepository.delete({ username: user.username.toLowerCase() });

			this.moderationLogService.log(me, 'rejectUserApplication', { applicationId: user.id, username: user.username, email, reason: user.signupReason });

			if (email) {
				this.emailService.sendEmail(email, 'Account declined',
					'Your account has been declined.',
					'Your account has been declined.');
			}

			return {};
		});
	}
}
