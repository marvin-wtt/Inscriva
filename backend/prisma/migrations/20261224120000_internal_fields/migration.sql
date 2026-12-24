-- CreateTable
CREATE TABLE `internal_fields` (
    `id` CHAR(26) NOT NULL,
    `event_id` CHAR(26) NOT NULL,
    -- Binary: keys are property names, so `Bus` and `bus` are two fields.
    `key` VARCHAR(191) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    `label` JSON NOT NULL,
    `type` ENUM('CHECKBOX', 'TEXT', 'CHOICE', 'NUMBER', 'DATE', 'FILE') NOT NULL,
    `options` JSON NULL,
    `privacy_category` VARCHAR(32) NULL,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `internal_fields_id_unique`(`id`),
    UNIQUE INDEX `internal_fields_event_id_key_unique`(`event_id`, `key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `internal_fields` ADD CONSTRAINT `internal_fields_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
