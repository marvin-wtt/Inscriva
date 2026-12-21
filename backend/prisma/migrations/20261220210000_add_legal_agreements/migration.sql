-- CreateTable
CREATE TABLE `legal_document_versions` (
    `id` CHAR(26) NOT NULL,
    `type` ENUM('IMPRINT', 'PRIVACY_POLICY', 'TERMS_OF_SERVICE', 'DATA_PROCESSING_AGREEMENT') NOT NULL,
    `version` INTEGER NOT NULL,
    `content` JSON NOT NULL,
    `published_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `legal_document_versions_id_unique`(`id`),
    UNIQUE INDEX `legal_document_versions_type_version_unique`(`type`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Move the existing documents in as their first version. An emptied document
-- (stored as JSON null) has nothing to keep. The old ULIDs are reused.
INSERT INTO `legal_document_versions` (`id`, `type`, `version`, `content`, `published_at`)
SELECT `id`, `type`, 1, `content`, COALESCE(`updated_at`, CURRENT_TIMESTAMP(3))
FROM `legal_documents`
WHERE `content` IS NOT NULL AND JSON_TYPE(`content`) = 'OBJECT';

-- Registrations pointed at the policy by its last edit time; the version just
-- created carries that time, so registrations made under it map onto it. Older
-- ones keep no reference: their text was overwritten long ago.
ALTER TABLE `registrations` ADD COLUMN `platform_privacy_policy_version_id` CHAR(26) NULL;

UPDATE `registrations` AS `r`
JOIN `legal_document_versions` AS `v`
  ON `v`.`type` = 'PRIVACY_POLICY'
 AND `r`.`platform_privacy_policy_updated_at` = `v`.`published_at`
SET `r`.`platform_privacy_policy_version_id` = `v`.`id`;

ALTER TABLE `registrations` DROP COLUMN `platform_privacy_policy_updated_at`;

DROP TABLE `legal_documents`;

-- CreateTable
CREATE TABLE `legal_agreement_acceptances` (
    `id` CHAR(26) NOT NULL,
    `version_id` CHAR(26) NOT NULL,
    `organization_id` CHAR(26) NULL,
    `organization_name` VARCHAR(255) NOT NULL,
    `user_id` CHAR(26) NULL,
    `user_name` VARCHAR(255) NOT NULL,
    `accepted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `organization_deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `legal_agreement_acceptances_id_unique`(`id`),
    INDEX `legal_agreement_acceptances_version_id_index`(`version_id`),
    INDEX `legal_agreement_acceptances_organization_id_index`(`organization_id`),
    INDEX `legal_agreement_acceptances_user_id_index`(`user_id`),
    INDEX `legal_agreement_acceptances_organization_deleted_at_index`(`organization_deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `registrations_platform_privacy_policy_version_id_index` ON `registrations`(`platform_privacy_policy_version_id`);

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_platform_privacy_policy_version_id_foreign` FOREIGN KEY (`platform_privacy_policy_version_id`) REFERENCES `legal_document_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legal_agreement_acceptances` ADD CONSTRAINT `legal_agreement_acceptances_version_id_foreign` FOREIGN KEY (`version_id`) REFERENCES `legal_document_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legal_agreement_acceptances` ADD CONSTRAINT `legal_agreement_acceptances_organization_id_foreign` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legal_agreement_acceptances` ADD CONSTRAINT `legal_agreement_acceptances_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
