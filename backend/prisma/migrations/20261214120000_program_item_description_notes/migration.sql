-- Existing details become team-only notes, so nothing turns public; the
-- public description starts empty.
-- AlterTable
ALTER TABLE `program_items` RENAME COLUMN `details` TO `notes`,
    ADD COLUMN `description` JSON NULL;
