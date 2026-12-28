-- Lists are sorted by these names. The database's default collation can be plain
-- byte order (the alpine image's is), which puts "Zebra" before "apple" and
-- "Ärzte" last; ICU's root collation sorts alphabetically on every install.
-- Prisma has no notion of collations, so the schema doesn't show this.
ALTER TABLE "users" ALTER COLUMN "name" TYPE VARCHAR(255) COLLATE "und-x-icu";
ALTER TABLE "organizations" ALTER COLUMN "name" TYPE VARCHAR(255) COLLATE "und-x-icu";
ALTER TABLE "newsletters" ALTER COLUMN "name" TYPE VARCHAR(255) COLLATE "und-x-icu";
