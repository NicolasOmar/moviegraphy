/*
  Warnings:

  - You are about to drop the column `countryMade` on the `Movies` table. All the data in the column will be lost.
  - Before the drop, each movie is linked to the Country whose `name`, `officialName`, `alpha2` or `alpha3`
    matches `countryMade` (trimmed, case-insensitive). Values that match no Country (e.g. 'UK', 'Holland',
    typos, comma-separated lists) are NOT migrated and are accepted as lost. Run the check query below
    before applying this migration to see which movies will end up without a country.

    SELECT "id", "name", "countryMade" FROM "Movies" m
    WHERE NOT EXISTS (
      SELECT 1 FROM "Countries" c
      WHERE LOWER(TRIM(m."countryMade")) IN (LOWER(c."name"), LOWER(c."officialName"), LOWER(c."alpha2"), LOWER(c."alpha3"))
    );
*/
-- Guard: with movies to migrate but no seeded Countries, every movie would silently lose its country.
-- Abort instead: no change is applied, but Prisma records this migration as failed. To recover:
--   1. npm run db:seed
--   2. npx prisma migrate resolve --rolled-back 20261220120000_integrate_countries_on_movies --config configs/prisma.config.ts
--   3. migrate again (npm run db:migrate / npm run db:migrate:prod)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Movies") AND NOT EXISTS (SELECT 1 FROM "Countries") THEN
    RAISE EXCEPTION 'Countries table is empty: seed it before applying this migration (movies would lose their country)';
  END IF;
END $$;

-- CreateTable
CREATE TABLE "CountriesOnMovies" (
    "movieId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CountriesOnMovies_pkey" PRIMARY KEY ("movieId","countryId")
);

-- AddForeignKey
ALTER TABLE "CountriesOnMovies" ADD CONSTRAINT "CountriesOnMovies_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CountriesOnMovies" ADD CONSTRAINT "CountriesOnMovies_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- MigrateData: link each movie to exactly one Country matching its former free-text `countryMade`.
-- DISTINCT ON keeps a single match per movie if a value happens to match several countries
-- (priority: name, alpha3, alpha2, officialName). Unmatched movies get no link (data accepted as lost).
INSERT INTO "CountriesOnMovies" ("movieId", "countryId")
SELECT DISTINCT ON (m."id") m."id", c."id"
FROM "Movies" m
JOIN "Countries" c
  ON LOWER(TRIM(m."countryMade")) IN (LOWER(c."name"), LOWER(c."officialName"), LOWER(c."alpha2"), LOWER(c."alpha3"))
ORDER BY
  m."id",
  CASE LOWER(TRIM(m."countryMade"))
    WHEN LOWER(c."name") THEN 1
    WHEN LOWER(c."alpha3") THEN 2
    WHEN LOWER(c."alpha2") THEN 3
    ELSE 4
  END;

-- AlterTable
ALTER TABLE "Movies" DROP COLUMN "countryMade";
