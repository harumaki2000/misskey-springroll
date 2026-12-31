/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

process.env.NODE_ENV = 'test';

import * as assert from 'assert';
import { describe, beforeAll, afterAll, test } from 'vitest';
import { api, signup } from '../utils.js';
import type * as misskey from 'misskey-js';

describe('registration approval (springroll)', () => {
	let root: misskey.entities.SignupResponse;

	beforeAll(async () => {
		root = await signup({ username: 'approvalroot' });
		await api('admin/update-meta', {
			requireApplicationForSignup: true,
			requireApplicationReason: true,
			emailRequiredForSignup: false,
		} as any, root);
	}, 1000 * 60 * 2);

	afterAll(async () => {
		await api('admin/update-meta', {
			requireApplicationForSignup: false,
		} as any, root);
	});

	test('理由なしでは申請できない', async () => {
		const res = await api('signup', {
			username: 'approvalnoreason',
			password: 'password',
		} as any);
		assert.strictEqual(res.status, 400);
	});

	test('申請すると承認待ちアカウントができ、同じusernameでは再申請できない', async () => {
		const res = await api('signup', {
			username: 'approvalalice',
			password: 'password',
			reason: 'please approve',
		} as any);
		assert.strictEqual(res.status, 204);

		const dup = await api('signup', {
			username: 'approvalalice',
			password: 'password',
			reason: 'again',
		} as any);
		assert.strictEqual(dup.status, 400);
	});

	test('承認前はサインインできない', async () => {
		const res = await api('signin-flow', {
			username: 'approvalalice',
			password: 'password',
		});
		assert.strictEqual(res.status, 403);
	});

	test('承認待ち一覧に出て、承認後はサインインできる', async () => {
		const list = await api('admin/applications/list' as any, { state: 'pending', limit: 100 } as any, root);
		assert.strictEqual(list.status, 200);
		const item = (list.body as any[]).find(x => x.username === 'approvalalice');
		assert.ok(item);
		assert.strictEqual(item.reason, 'please approve');

		const approve = await api('admin/applications/approve' as any, { applicationId: item.id } as any, root);
		assert.strictEqual(approve.status, 200);

		const res = await api('signin-flow', {
			username: 'approvalalice',
			password: 'password',
		});
		assert.strictEqual(res.status, 200);
	});

	test('却下するとアカウントが削除され、同じusernameで再申請できる', async () => {
		const res = await api('signup', {
			username: 'approvalbob',
			password: 'password',
			reason: 'please approve',
		} as any);
		assert.strictEqual(res.status, 204);

		const list = await api('admin/applications/list' as any, { state: 'pending', limit: 100 } as any, root);
		const item = (list.body as any[]).find(x => x.username === 'approvalbob');
		assert.ok(item);

		const reject = await api('admin/applications/reject' as any, { applicationId: item.id } as any, root);
		assert.strictEqual(reject.status, 200);

		// アカウントの物理削除はキューで非同期に行われるため、再申請できるまで待つ
		let againStatus = 0;
		for (let i = 0; i < 60; i++) {
			const again = await api('signup', {
				username: 'approvalbob',
				password: 'password',
				reason: 'second try',
			} as any);
			againStatus = again.status;
			if (againStatus === 204) break;
			await new Promise(resolve => setTimeout(resolve, 500));
		}
		assert.strictEqual(againStatus, 204);
	});
});
