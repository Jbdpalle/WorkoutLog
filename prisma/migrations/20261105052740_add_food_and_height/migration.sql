-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "heightCm" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "FoodLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "mealSlot" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "calories" INTEGER,
    "isCustom" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "FoodLog" ADD CONSTRAINT "FoodLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
