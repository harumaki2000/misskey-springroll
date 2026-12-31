/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Inject, Injectable } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { DI } from '@/di-symbols.js';
import type { UsedUsernamesRepository, UsersRepository } from '@/models/_.js';
import type Logger from '@/logger.js';
import { bindThis } from '@/decorators.js';
import { DeleteAccountService } from '@/core/DeleteAccountService.js';
import { IdService } from '@/core/IdService.js';
import { MetaService } from '@/core/MetaService.js';
import { RoleService } from '@/core/RoleService.js';
import { QueueLoggerService } from '../QueueLoggerService.js';

/**
 * 承認待ち申請の期限切れ削除（springroll）。
 * meta.applicationExpiryDays 日を過ぎた未承認ローカルアカウントを削除し、
 * usernameを解放して再申請できるようにする。0の場合は無効。
 */
@Injectable()
export class CheckExpiredApplicationsProcessorService {
	private logger: Logger;

	constructor(
		@Inject(DI.usersRepository)
		private usersRepository: UsersRepository,

		@Inject(DI.usedUsernamesRepository)
		private usedUsernamesRepository: UsedUsernamesRepository,

		private deleteAccountService: DeleteAccountService,
		private metaService: MetaService,
		private idService: IdService,
		private roleService: RoleService,
		private queueLoggerService: QueueLoggerService,
	) {
		this.logger = this.queueLoggerService.logger.createSubLogger('check-expired-applications');
	}

	@bindThis
	public async process(): Promise<void> {
		const meta = await this.metaService.fetch(true);
		if (!meta.requireApplicationForSignup || meta.applicationExpiryDays <= 0) {
			return;
		}

		this.logger.info('Checking expired pending applications...');

		const cutoff = Date.now() - (meta.applicationExpiryDays * 24 * 60 * 60 * 1000);
		const pending = await this.usersRepository.find({
			where: {
				approved: false,
				host: IsNull(),
				isDeleted: false,
			},
			order: { id: 'ASC' },
		});

		let deleted = 0;
		for (const user of pending) {
			if (this.idService.parse(user.id).date.getTime() >= cutoff) {
				// IDは時刻順なので、これ以降は期限内
				break;
			}
			// root・モデレーターは絶対に消さない
			if (meta.rootUserId === user.id) continue;
			if (await this.roleService.isModerator(user)) continue;

			// 承認との競合を防ぐため、先に削除中として確保する（却下と同じ形）
			const claim = await this.usersRepository.update(
				{ id: user.id, approved: false, isDeleted: false },
				{ isDeleted: true },
			);
			if (claim.affected === 0) continue;

			try {
				await this.deleteAccountService.deleteAccount(user);
			} catch (err) {
				await this.usersRepository.update({ id: user.id }, { isDeleted: false });
				this.logger.error(`Failed to delete expired application ${user.id}`, { error: err });
				continue;
			}
			await this.usedUsernamesRepository.delete({ username: user.username.toLowerCase() });
			deleted++;
		}

		this.logger.succ(`Expired pending applications checked. Deleted: ${deleted}`);
	}
}
