-- AlterTable
ALTER TABLE `roommate_preferences` ADD COLUMN `answers_fingerprint` CHAR(64) NULL,
    MODIFY `to_registration_id` CHAR(26) NULL;
