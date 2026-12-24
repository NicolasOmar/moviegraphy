-- CreateTable
CREATE TABLE "Directors" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "lastName" VARCHAR(100) NOT NULL,
    "bornDate" TIMESTAMP(3) NOT NULL,
    "deadDate" TIMESTAMP(3),
    "genderId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Directors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CountriesOnDirectors" (
    "directorId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CountriesOnDirectors_pkey" PRIMARY KEY ("directorId","countryId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Directors_id_key" ON "Directors"("id");

-- CreateIndex
CREATE UNIQUE INDEX "Directors_name_lastName_userId_key" ON "Directors"("name", "lastName", "userId");

-- AddForeignKey
ALTER TABLE "Directors" ADD CONSTRAINT "Directors_genderId_fkey" FOREIGN KEY ("genderId") REFERENCES "Genders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Directors" ADD CONSTRAINT "Directors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CountriesOnDirectors" ADD CONSTRAINT "CountriesOnDirectors_directorId_fkey" FOREIGN KEY ("directorId") REFERENCES "Directors"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CountriesOnDirectors" ADD CONSTRAINT "CountriesOnDirectors_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Countries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

