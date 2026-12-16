-- CreateTable
CREATE TABLE `user_passkeys` (
    `id` CHAR(26) NOT NULL,
    `user_id` CHAR(26) NOT NULL,
    `credential_id` VARCHAR(512) NOT NULL,
    `public_key` LONGBLOB NOT NULL,
    `counter` INTEGER NOT NULL DEFAULT 0,
    `transports` JSON NULL,
    `device_type` VARCHAR(32) NOT NULL,
    `backed_up` BOOLEAN NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `last_used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `user_passkeys_id_unique`(`id`),
    UNIQUE INDEX `user_passkeys_credential_id_unique`(`credential_id`),
    INDEX `user_passkeys_user_id_index`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `passkey_challenges` (
    `id` CHAR(26) NOT NULL,
    `challenge` VARCHAR(255) NOT NULL,
    `type` ENUM('REGISTRATION', 'AUTHENTICATION') NOT NULL,
    `user_id` CHAR(26) NULL,
    `session_hash` CHAR(64) NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `passkey_challenges_id_unique`(`id`),
    UNIQUE INDEX `passkey_challenges_challenge_unique`(`challenge`),
    INDEX `passkey_challenges_user_id_index`(`user_id`),
    INDEX `passkey_challenges_expires_at_index`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_passkeys` ADD CONSTRAINT `user_passkeys_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `passkey_challenges` ADD CONSTRAINT `passkey_challenges_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- Refresh tokens give way to sessions: everyone signs in once more. Emailed
-- links still open stop working too: only their hash is kept from now on.
DELETE FROM `tokens`;

-- AlterTable
ALTER TABLE `tokens` MODIFY `type` ENUM('RESET_PASSWORD', 'VERIFY_EMAIL', 'RESTRICTED_ACCESS', 'CHANGE_EMAIL') NOT NULL,
    DROP COLUMN `token`,
    ADD COLUMN `email` VARCHAR(255) NULL,
    ADD COLUMN `token_hash` CHAR(64) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `tokens_token_hash_unique` ON `tokens`(`token_hash`);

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
    `second_factor` BOOLEAN NOT NULL DEFAULT false,

    UNIQUE INDEX `sessions_id_unique`(`id`),
    UNIQUE INDEX `sessions_token_hash_unique`(`token_hash`),
    INDEX `sessions_user_id_index`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE `user_two_factor` MODIFY `secret` VARCHAR(128) NOT NULL,
    ADD COLUMN `last_used_step` INTEGER NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `failed_login_attempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `login_locked_until` DATETIME(3) NULL;

-- Recovery codes belong to the user, so passkey users get them too
ALTER TABLE `two_factor_recovery_codes` DROP FOREIGN KEY `two_factor_recovery_codes_user_id_foreign`;

-- AddForeignKey
ALTER TABLE `two_factor_recovery_codes` ADD CONSTRAINT `two_factor_recovery_codes_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
