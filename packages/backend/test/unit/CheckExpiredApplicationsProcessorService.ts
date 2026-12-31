/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { describe, expect, test, vi } from 'vitest';
import { CheckExpiredApplicationsProcessorService } from '@/queue/processors/CheckExpiredApplicationsProcessorService.js';

const DAY = 24 * 60 * 60 * 1000;

function makeProcessor(opts: {
	expiryDays: number;
	requireApplication?: boolean;
	pending: { id: string; usernameLower: string; ageDays: number; moderator?: boolean }[];
	rootUserId?: string | null;
}) {
	const now = Date.now();
	const users = opts.pending.map(p => ({
		id: p.id,
		username: p.usernameLower,
		approved: false,
		host: null,
		isDeleted: false,
		ageDays: p.ageDays,
		moderator: p.moderator ?? false,
	}));
	const deleted: string[] = [];
	const freedUsernames: string[] = [];

	const processor = new CheckExpiredApplicationsProcessorService(
		{
			find: vi.fn(async () => users),
			update: vi.fn(async (where: { id: string }) => ({ affected: 1, raw: [], generatedMaps: [] })),
		} as never,
		{
			delete: vi.fn(async (where: { username: string }) => { freedUsernames.push(where.username); }),
		} as never,
		{
			deleteAccount: vi.fn(async (user: { id: string }) => { deleted.push(user.id); }),
		} as never,
		{
			fetch: vi.fn(async () => ({
				requireApplicationForSignup: opts.requireApplication ?? true,
				applicationExpiryDays: opts.expiryDays,
				rootUserId: opts.rootUserId ?? null,
			})),
		} as never,
		{
			parse: vi.fn((id: string) => ({
				date: new Date(now - ((users.find(u => u.id === id)?.ageDays ?? 0) * DAY)),
			})),
		} as never,
		{
			isModerator: vi.fn(async (user: { moderator?: boolean }) => user.moderator ?? false),
		} as never,
		{
			logger: {
				createSubLogger: () => ({
					info: vi.fn(),
					succ: vi.fn(),
					error: vi.fn(),
				}),
			},
		} as never,
	);

	return { processor, deleted, freedUsernames };
}

describe('CheckExpiredApplicationsProcessorService', () => {
	test('期限を過ぎた承認待ちだけ削除してusernameを解放する', async () => {
		const { processor, deleted, freedUsernames } = makeProcessor({
			expiryDays: 30,
			pending: [
				{ id: 'old', usernameLower: 'olduser', ageDays: 31 },
				{ id: 'new', usernameLower: 'newuser', ageDays: 1 },
			],
		});
		await processor.process();
		expect(deleted).toEqual(['old']);
		expect(freedUsernames).toEqual(['olduser']);
	});

	test('モデレーターとrootは期限を過ぎても削除しない', async () => {
		const { processor, deleted } = makeProcessor({
			expiryDays: 30,
			rootUserId: 'root',
			pending: [
				{ id: 'root', usernameLower: 'root', ageDays: 100 },
				{ id: 'mod', usernameLower: 'mod', ageDays: 100, moderator: true },
				{ id: 'old', usernameLower: 'olduser', ageDays: 100 },
			],
		});
		await processor.process();
		expect(deleted).toEqual(['old']);
	});

	test('有効期限0なら何も削除しない', async () => {
		const { processor, deleted } = makeProcessor({
			expiryDays: 0,
			pending: [{ id: 'old', usernameLower: 'olduser', ageDays: 100 }],
		});
		await processor.process();
		expect(deleted).toEqual([]);
	});

	test('承認申請制が無効なら何も削除しない', async () => {
		const { processor, deleted } = makeProcessor({
			expiryDays: 30,
			requireApplication: false,
			pending: [{ id: 'old', usernameLower: 'olduser', ageDays: 100 }],
		});
		await processor.process();
		expect(deleted).toEqual([]);
	});
});
