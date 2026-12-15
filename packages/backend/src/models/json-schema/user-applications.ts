/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

export const packedUserApplicationSchema = {
	type: 'object',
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
			example: 'alice',
		},
		email: {
			type: 'string',
			optional: false, nullable: false,
		},
		reason: {
			type: 'string',
			optional: false, nullable: false,
		},
		state: {
			type: 'string',
			optional: false, nullable: false,
			example: 'pending',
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
} as const;
