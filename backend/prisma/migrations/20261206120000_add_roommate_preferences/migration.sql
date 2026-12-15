-- CreateTable
CREATE TABLE `roommate_preferences` (
    `id` CHAR(26) NOT NULL,
    `event_id` CHAR(26) NOT NULL,
    `from_registration_id` CHAR(26) NOT NULL,
    `to_registration_id` CHAR(26) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `roommate_preferences_event_id_foreign`(`event_id`),
    INDEX `roommate_preferences_to_registration_id_foreign`(`to_registration_id`),
    UNIQUE INDEX `roommate_preferences_unique`(`from_registration_id`, `to_registration_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `roommate_preferences` ADD CONSTRAINT `roommate_preferences_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roommate_preferences` ADD CONSTRAINT `roommate_preferences_from_registration_id_foreign` FOREIGN KEY (`from_registration_id`) REFERENCES `registrations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roommate_preferences` ADD CONSTRAINT `roommate_preferences_to_registration_id_foreign` FOREIGN KEY (`to_registration_id`) REFERENCES `registrations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

