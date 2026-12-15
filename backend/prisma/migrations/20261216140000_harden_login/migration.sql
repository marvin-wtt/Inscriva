-- AlterTable
ALTER TABLE `users` ADD COLUMN `failed_login_attempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `login_locked_until` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `user_two_factor` ADD COLUMN `last_used_step` INTEGER NULL;

