/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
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
export class FixMigrationDrift1797026935905 {
    name = 'FixMigrationDrift1797026935905'

    /**
     * @param {QueryRunner} queryRunner
     */
    async up(queryRunner) {
        await queryRunner.query(`ALTER TABLE "user_application" DROP CONSTRAINT "FK_user_application_reviewedById_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_note_expires_at"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_user_application_username"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_user_application_state"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_user_application_email"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_user_application_createdAt"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "preservedUsernames"`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "preservedUsernames" text NOT NULL DEFAULT ''`);
        await queryRunner.query(`CREATE INDEX "IDX_cc0d91abac9eb3b825f69be83e" ON "user_application"  ("username") `);
        await queryRunner.query(`CREATE INDEX "IDX_36c6b5434c65731017ca61e6e9" ON "user_application"  ("state") `);
        await queryRunner.query(`ALTER TABLE "user_application" ADD CONSTRAINT "FK_6806a83f17e52e56ad3a33c4477" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    /**
     * @param {QueryRunner} queryRunner
     */
    async down(queryRunner) {
        await queryRunner.query(`ALTER TABLE "user_application" DROP CONSTRAINT "FK_6806a83f17e52e56ad3a33c4477"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_36c6b5434c65731017ca61e6e9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_cc0d91abac9eb3b825f69be83e"`);
        await queryRunner.query(`ALTER TABLE "meta" DROP COLUMN "preservedUsernames"`);
        await queryRunner.query(`ALTER TABLE "meta" ADD "preservedUsernames" character varying(1024) array NOT NULL DEFAULT '{admin,administrator,root,system,maintainer,host,mod,moderator,owner,superuser,staff,auth,i,me,everyone,all,mention,mentions,example,user,users,account,accounts,official,help,helps,support,supports,info,information,informations,announce,announces,announcement,announcements,notice,notification,notifications,dev,developer,developers,tech,misskey}'`);
        await queryRunner.query(`CREATE INDEX "IDX_user_application_createdAt" ON "user_application" USING btree ("createdAt") `);
        await queryRunner.query(`CREATE INDEX "IDX_user_application_email" ON "user_application" USING btree ("email") `);
        await queryRunner.query(`CREATE INDEX "IDX_user_application_state" ON "user_application" USING btree ("state") `);
        await queryRunner.query(`CREATE INDEX "IDX_user_application_username" ON "user_application" USING btree ("username") `);
        await queryRunner.query(`CREATE INDEX "IDX_note_expires_at" ON "note" USING btree ("expiresAt") WHERE ("expiresAt" IS NOT NULL)`);
        await queryRunner.query(`ALTER TABLE "user_application" ADD CONSTRAINT "FK_user_application_reviewedById_user_id" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    }
}
