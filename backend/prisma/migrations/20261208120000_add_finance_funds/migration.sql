-- AlterTable
ALTER TABLE `event_finances` ADD COLUMN `last_transfer_number` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN `transfer_number_prefix` VARCHAR(8) NOT NULL DEFAULT 'T';

-- AlterTable
ALTER TABLE `files` ADD COLUMN `fund_transfer_id` CHAR(26) NULL;

-- AlterTable
ALTER TABLE `expenses` ADD COLUMN `fund_id` CHAR(26) NULL;

-- AlterTable
ALTER TABLE `incomes` ADD COLUMN `fund_id` CHAR(26) NULL;

-- AlterTable
ALTER TABLE `payouts` ADD COLUMN `fund_id` CHAR(26) NULL;

-- AlterTable
ALTER TABLE `payments` ADD COLUMN `fund_id` CHAR(26) NULL;

-- CreateTable
CREATE TABLE `finance_funds` (
    `id` CHAR(26) NOT NULL,
    `event_id` CHAR(26) NOT NULL,
    `name` JSON NOT NULL,
    `kind` ENUM('CASH', 'ACCOUNT') NOT NULL DEFAULT 'ACCOUNT',
    `bank_account_holder` VARCHAR(255) NULL,
    `bank_iban` VARCHAR(34) NULL,
    `bank_bic` VARCHAR(11) NULL,
    `opening_balance` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `position` INTEGER UNSIGNED NOT NULL DEFAULT 0,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `finance_funds_id_unique`(`id`),
    INDEX `finance_funds_event_id_index`(`event_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `finance_fee_funds` (
    `event_id` CHAR(26) NOT NULL,
    `group` VARCHAR(2) NOT NULL,
    `fund_id` CHAR(26) NOT NULL,

    INDEX `finance_fee_funds_fund_id_index`(`fund_id`),
    PRIMARY KEY (`event_id`, `group`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fund_transfers` (
    `id` CHAR(26) NOT NULL,
    `event_id` CHAR(26) NOT NULL,
    `number` INTEGER UNSIGNED NOT NULL,
    `from_fund_id` CHAR(26) NOT NULL,
    `to_fund_id` CHAR(26) NOT NULL,
    `amount` INTEGER UNSIGNED NOT NULL,
    `transferred_on` CHAR(10) NULL,
    `note` VARCHAR(255) NULL,
    `locale` VARCHAR(10) NOT NULL,
    `created_by_user_id` CHAR(26) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `fund_transfers_id_unique`(`id`),
    INDEX `fund_transfers_from_fund_id_index`(`from_fund_id`),
    INDEX `fund_transfers_to_fund_id_index`(`to_fund_id`),
    INDEX `fund_transfers_created_by_user_id_index`(`created_by_user_id`),
    UNIQUE INDEX `fund_transfers_event_id_number_unique`(`event_id`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Backfill: every event gets one fund, named like the old "shared funds"
-- in the language of its first country, and every group's fees go to it.
-- Ids are ULIDs: this moment's time part plus the event id's random part.
SET @ms = CAST(FLOOR(UNIX_TIMESTAMP(NOW(3)) * 1000) AS UNSIGNED);

INSERT INTO `finance_funds` (`id`, `event_id`, `name`, `position`)
SELECT
    CONCAT(
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 45) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 40) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 35) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 30) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 25) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 20) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 15) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 10) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 5) & 31) + 1, 1),
        SUBSTRING('0123456789ABCDEFGHJKMNPQRSTVWXYZ', ((@ms >> 0) & 31) + 1, 1),
        SUBSTRING(e.`id`, 11, 16)
    ),
    e.`id`,
    -- Named in each language the event's groups write in, like its categories.
    JSON_MERGE_PATCH(
        IF(
            JSON_CONTAINS(LOWER(e.`countries`), '"gb"')
                OR JSON_CONTAINS(LOWER(e.`countries`), '"us"')
                OR NOT (
                    JSON_CONTAINS(LOWER(e.`countries`), '"de"')
                    OR JSON_CONTAINS(LOWER(e.`countries`), '"fr"')
                    OR JSON_CONTAINS(LOWER(e.`countries`), '"pl"')
                    OR JSON_CONTAINS(LOWER(e.`countries`), '"cz"')
                ),
            JSON_OBJECT('en', 'Shared funds'),
            JSON_OBJECT()
        ),
        IF(JSON_CONTAINS(LOWER(e.`countries`), '"de"'), JSON_OBJECT('de', 'Gemeinsame Kasse'), JSON_OBJECT()),
        IF(JSON_CONTAINS(LOWER(e.`countries`), '"fr"'), JSON_OBJECT('fr', 'Caisse commune'), JSON_OBJECT()),
        IF(JSON_CONTAINS(LOWER(e.`countries`), '"pl"'), JSON_OBJECT('pl', 'Wspólna kasa'), JSON_OBJECT()),
        IF(JSON_CONTAINS(LOWER(e.`countries`), '"cz"'), JSON_OBJECT('cs', 'Společná pokladna'), JSON_OBJECT())
    ),
    0
FROM `events` e;

INSERT INTO `finance_fee_funds` (`event_id`, `group`, `fund_id`)
SELECT e.`id`, LOWER(c.`country`), f.`id`
FROM `events` e
JOIN `finance_funds` f ON f.`event_id` = e.`id`
JOIN JSON_TABLE(e.`countries`, '$[*]' COLUMNS (`country` VARCHAR(2) PATH '$')) c;

UPDATE `expenses` x
JOIN `finance_funds` f ON f.`event_id` = x.`event_id`
SET x.`fund_id` = f.`id`
WHERE x.`paid_by_user_id` IS NULL AND x.`paid_by_name` IS NULL;

UPDATE `incomes` x JOIN `finance_funds` f ON f.`event_id` = x.`event_id` SET x.`fund_id` = f.`id`;
UPDATE `payouts` x JOIN `finance_funds` f ON f.`event_id` = x.`event_id` SET x.`fund_id` = f.`id`;
UPDATE `payments` x JOIN `finance_funds` f ON f.`event_id` = x.`event_id` SET x.`fund_id` = f.`id`;

ALTER TABLE `incomes` MODIFY `fund_id` CHAR(26) NOT NULL;
ALTER TABLE `payouts` MODIFY `fund_id` CHAR(26) NOT NULL;
ALTER TABLE `payments` MODIFY `fund_id` CHAR(26) NOT NULL;

-- CreateIndex
CREATE INDEX `files_fund_transfer_id_index` ON `files`(`fund_transfer_id`);

-- CreateIndex
CREATE INDEX `expenses_fund_id_index` ON `expenses`(`fund_id`);

-- CreateIndex
CREATE INDEX `incomes_fund_id_index` ON `incomes`(`fund_id`);

-- CreateIndex
CREATE INDEX `payouts_fund_id_index` ON `payouts`(`fund_id`);

-- CreateIndex
CREATE INDEX `payments_fund_id_index` ON `payments`(`fund_id`);

-- AddForeignKey
ALTER TABLE `files` ADD CONSTRAINT `files_fund_transfer_id_fkey` FOREIGN KEY (`fund_transfer_id`) REFERENCES `fund_transfers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finance_funds` ADD CONSTRAINT `finance_funds_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finance_fee_funds` ADD CONSTRAINT `finance_fee_funds_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `finance_fee_funds` ADD CONSTRAINT `finance_fee_funds_fund_id_foreign` FOREIGN KEY (`fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fund_transfers` ADD CONSTRAINT `fund_transfers_event_id_foreign` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fund_transfers` ADD CONSTRAINT `fund_transfers_event_id_finance_foreign` FOREIGN KEY (`event_id`) REFERENCES `event_finances`(`event_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fund_transfers` ADD CONSTRAINT `fund_transfers_from_fund_id_foreign` FOREIGN KEY (`from_fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fund_transfers` ADD CONSTRAINT `fund_transfers_to_fund_id_foreign` FOREIGN KEY (`to_fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fund_transfers` ADD CONSTRAINT `fund_transfers_created_by_user_id_foreign` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_fund_id_foreign` FOREIGN KEY (`fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `incomes` ADD CONSTRAINT `incomes_fund_id_foreign` FOREIGN KEY (`fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payouts` ADD CONSTRAINT `payouts_fund_id_foreign` FOREIGN KEY (`fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_fund_id_foreign` FOREIGN KEY (`fund_id`) REFERENCES `finance_funds`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_event_id_finance_foreign` FOREIGN KEY (`event_id`) REFERENCES `event_finances`(`event_id`) ON DELETE CASCADE ON UPDATE CASCADE;

