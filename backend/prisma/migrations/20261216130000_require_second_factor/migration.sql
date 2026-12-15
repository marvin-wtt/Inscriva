-- AlterTable
ALTER TABLE `users` ADD COLUMN `second_factor_required_since` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `sessions` ADD COLUMN `second_factor` BOOLEAN NOT NULL DEFAULT false;

