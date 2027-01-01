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
export class AccountFirstApproval1798738987648 {
    name = 'AccountFirstApproval1798738987648'

    /**
     * @param {QueryRunner} queryRunner
     */
    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "user" ADD "approved" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."approved" IS 'Whether the User is approved (springroll registration approval).'`);
        await queryRunner.query(`ALTER TABLE "user" ADD "signupReason" character varying(1000)`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."signupReason" IS 'Reason given at signup when registration approval is required (springroll).'`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "requireApplicationReason" boolean NOT NULL DEFAULT true`);
        await queryRunner.query(`ALTER TABLE "user_pending" ADD "signupReason" character varying(1000)`);
        await queryRunner.query(`ALTER TABLE "user_pending" ADD "requireApproval" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`CREATE INDEX "IDX_79f05150939cd47c70c8983c0d" ON "user"  ("approved") `);
    }

    /**
     * @param {QueryRunner} queryRunner
     */
    async down(queryRunner) {
        await queryRunner.query(`DROP INDEX "public"."IDX_79f05150939cd47c70c8983c0d"`);
        await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "requireApproval"`);
        await queryRunner.query(`ALTER TABLE "user_pending" DROP COLUMN "signupReason"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "requireApplicationReason"`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."signupReason" IS 'Reason given at signup when registration approval is required (springroll).'`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "signupReason"`);
        await queryRunner.query(`COMMENT ON COLUMN "user"."approved" IS 'Whether the User is approved (springroll registration approval).'`);
        await queryRunner.query(`ALTER TABLE "user" DROP COLUMN "approved"`);
    }
}
