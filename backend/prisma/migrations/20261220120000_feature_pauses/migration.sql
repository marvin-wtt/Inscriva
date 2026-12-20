-- CreateTable
CREATE TABLE `feature_pauses` (
    `feature` VARCHAR(64) NOT NULL,
    `note` JSON NULL,
    `paused_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `paused_by_user_id` CHAR(26) NULL,

    INDEX `feature_pauses_paused_by_user_id_index`(`paused_by_user_id`),
    PRIMARY KEY (`feature`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `feature_pauses` ADD CONSTRAINT `feature_pauses_paused_by_user_id_foreign` FOREIGN KEY (`paused_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
