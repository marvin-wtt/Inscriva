-- CreateTable
CREATE TABLE `payment_collections` (
    `event_id` CHAR(26) NOT NULL,
    `auto_requests` BOOLEAN NOT NULL DEFAULT false,
    `methods` JSON NULL,
    `reference_text` VARCHAR(40) NULL,
    `due_rule` ENUM('AFTER_REQUEST', 'FIXED_DATE', 'BEFORE_START') NOT NULL DEFAULT 'AFTER_REQUEST',
    `due_days` SMALLINT UNSIGNED NOT NULL DEFAULT 14,
    `due_date` CHAR(10) NULL,
    `min_due_days` SMALLINT UNSIGNED NOT NULL DEFAULT 7,
    `auto_reminders_since` DATETIME(3) NULL,
    `reminder_after_days` SMALLINT UNSIGNED NOT NULL DEFAULT 3,
    `reminder_interval_days` SMALLINT UNSIGNED NOT NULL DEFAULT 7,
    `max_reminders` TINYINT UNSIGNED NOT NULL DEFAULT 2,

    PRIMARY KEY (`event_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payment_requests` (
    `id` CHAR(26) NOT NULL,
    `registration_id` CHAR(26) NOT NULL,
    `amount` INTEGER UNSIGNED NULL,
    `asked_total` INTEGER UNSIGNED NULL,
    `due_on` CHAR(10) NOT NULL,
    `requested_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reminded_at` DATETIME(3) NULL,
    `reminder_count` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `created_by_user_id` CHAR(26) NULL,

    UNIQUE INDEX `payment_requests_id_unique`(`id`),
    INDEX `payment_requests_registration_id_requested_at_index`(`registration_id`, `requested_at`),
    INDEX `payment_requests_created_by_user_id_index`(`created_by_user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payment_collections` ADD CONSTRAINT `payment_collections_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_requests` ADD CONSTRAINT `payment_requests_registration_id_foreign` FOREIGN KEY (`registration_id`) REFERENCES `registrations`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment_requests` ADD CONSTRAINT `payment_requests_created_by_user_id_foreign` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
