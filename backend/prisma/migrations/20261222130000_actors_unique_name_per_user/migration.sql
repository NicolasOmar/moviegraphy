-- DropIndex
DROP INDEX "Actors_name_lastName_key";

-- CreateIndex
CREATE UNIQUE INDEX "Actors_name_lastName_userId_key" ON "Actors"("name", "lastName", "userId");

