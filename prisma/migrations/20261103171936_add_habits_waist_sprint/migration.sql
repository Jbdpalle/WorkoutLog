-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "sprintStartDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "waistUnit" TEXT NOT NULL DEFAULT 'cm';

-- CreateTable
CREATE TABLE "HabitLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trained" BOOLEAN NOT NULL DEFAULT false,
    "protein" BOOLEAN NOT NULL DEFAULT false,
    "dinnerBy7" BOOLEAN NOT NULL DEFAULT false,
    "noTakeout" BOOLEAN NOT NULL DEFAULT false,
    "sleptWell" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WaistLog" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "waistCm" DOUBLE PRECISION NOT NULL,
    "photoTaken" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WaistLog_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WaistLog" ADD CONSTRAINT "WaistLog_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
