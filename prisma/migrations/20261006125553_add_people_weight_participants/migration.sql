-- Adds multi-person support (Person, WeightLog, WorkoutParticipant) without
-- losing any existing data: every pre-existing workout and exercise entry
-- is attributed to a single seeded "Me" person, which you can rename (and
-- add more people alongside) from the People page after this runs.

-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeightLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "weightKg" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeightLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutParticipant" (
    "id" TEXT NOT NULL,
    "workoutId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,

    CONSTRAINT "WorkoutParticipant_pkey" PRIMARY KEY ("id")
);

-- AlterTable: Settings gets a display-only unit preference (Postgres
-- back-fills the DEFAULT into existing rows automatically).
ALTER TABLE "Settings" ADD COLUMN     "weightUnit" TEXT NOT NULL DEFAULT 'kg';

-- AlterTable: Exercise's new columns start nullable/defaulted so existing
-- rows don't break, then get backfilled and locked down below.
ALTER TABLE "Exercise" ADD COLUMN     "completed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "personId" TEXT;

-- Seed the default person every pre-existing row will be attributed to.
-- Fixed id (not a real cuid) — fine, Prisma only applies @default(cuid())
-- when it creates new rows itself, not to existing ones like this.
INSERT INTO "Person" ("id", "name", "isDefault", "order")
VALUES ('default-person', 'Me', true, 0);

-- Backfill: every existing workout gets that person as its sole participant.
INSERT INTO "WorkoutParticipant" ("id", "workoutId", "personId")
SELECT 'wp-' || "id", "id", 'default-person' FROM "WorkoutLog";

-- Backfill: every existing exercise entry is attributed to that person.
UPDATE "Exercise" SET "personId" = 'default-person' WHERE "personId" IS NULL;

-- Now that every row has a value, enforce NOT NULL going forward.
ALTER TABLE "Exercise" ALTER COLUMN "personId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutParticipant_workoutId_personId_key" ON "WorkoutParticipant"("workoutId", "personId");

-- CreateIndex
CREATE INDEX "Exercise_personId_name_idx" ON "Exercise"("personId", "name");

-- AddForeignKey
ALTER TABLE "WeightLog" ADD CONSTRAINT "WeightLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutParticipant" ADD CONSTRAINT "WorkoutParticipant_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "WorkoutLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutParticipant" ADD CONSTRAINT "WorkoutParticipant_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
