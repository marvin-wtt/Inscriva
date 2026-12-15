-- Refresh tokens give way to sessions: everyone signs in once more.
DELETE FROM `tokens` WHERE `type` IN ('ACCESS', 'REFRESH');

-- AlterTable
ALTER TABLE `tokens` MODIFY `type` ENUM('RESET_PASSWORD', 'VERIFY_EMAIL', 'RESTRICTED_ACCESS') NOT NULL;

-- CreateTable
CREATE TABLE `sessions` (
    `id` CHAR(26) NOT NULL,
    `user_id` CHAR(26) NOT NULL,
    `token_hash` CHAR(64) NOT NULL,
    `remember` BOOLEAN NOT NULL,
    `user_agent` VARCHAR(255) NULL,
    `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `last_used_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `authenticated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sessions_id_unique`(`id`),
    UNIQUE INDEX `sessions_token_hash_unique`(`token_hash`),
    INDEX `sessions_user_id_index`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

