/*
 * SPDX-FileCopyrightText: harumaki2000
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * @typedef {import('typeorm').MigrationInterface} MigrationInterface
 * @typedef {import('typeorm').QueryRunner} QueryRunner
 */

/**
 * @class
 * @implements {MigrationInterface}
 */
export class AddApplicationExpiryDays1798757195858 {
    name = 'AddApplicationExpiryDays1798757195858'

    /**
     * @param {QueryRunner} queryRunner
     */
    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "meta" ADD "applicationExpiryDays" integer NOT NULL DEFAULT '30'`);
        await queryRunner.query(`COMMENT ON COLUMN "meta"."applicationExpiryDays" IS 'Days until a pending registration application expires (springroll). 0 disables expiry.'`);
    }

    /**
     * @param {QueryRunner} queryRunner
     */
    async down(queryRunner) {
        await queryRunner.query(`COMMENT ON COLUMN "meta"."applicationExpiryDays" IS 'Days until a pending registration application expires (springroll). 0 disables expiry.'`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "applicationExpiryDays"`);
    }
}
