-- AlterTable
ALTER TABLE `registrations` ADD COLUMN `proof_records` JSON NULL;

-- Each consent text becomes a proof record with it as the title. The answer
-- is unknown: only given consents were kept, under a label never stored.
UPDATE `registrations` AS `r`
SET `r`.`proof_records` = (
    SELECT JSON_OBJECTAGG(
        `k`.`path`,
        JSON_OBJECT(
            'context', JSON_ARRAY(),
            'title', JSON_UNQUOTE(JSON_EXTRACT(`r`.`consent_texts`, CONCAT('$."', `k`.`path`, '"')))
        )
    )
    FROM JSON_TABLE(
        JSON_KEYS(`r`.`consent_texts`),
        '$[*]' COLUMNS (`path` VARCHAR(255) PATH '$')
    ) AS `k`
)
WHERE `r`.`consent_texts` IS NOT NULL;

-- AlterTable
ALTER TABLE `registrations` DROP COLUMN `consent_texts`;
