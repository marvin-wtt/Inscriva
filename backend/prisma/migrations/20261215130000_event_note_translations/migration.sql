-- Title and content become translatable: existing text is untranslated. Widened
-- first, so the wrapped text fits before the columns become JSON.
ALTER TABLE `event_notes` MODIFY `title` TEXT NOT NULL,
    MODIFY `body` TEXT NULL;

UPDATE `event_notes`
SET `title` = JSON_OBJECT('default', `title`),
    `body` = IF(TRIM(`body`) = '', NULL, JSON_OBJECT('default', `body`));

-- AlterTable
ALTER TABLE `event_notes` MODIFY `title` JSON NOT NULL,
    MODIFY `body` JSON NULL,
                         MODIFY `icon` VARCHAR(64) NOT NULL;
