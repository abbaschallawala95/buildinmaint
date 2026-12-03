-- Phase 3: wings and unit types. Additive only; existing rows get no wing and unitType FLAT.
-- CreateEnum
CREATE TYPE "UnitType" AS ENUM ('FLAT', 'BUNGALOW', 'ROW_HOUSE', 'PLOT', 'SHOP', 'OTHER');

-- AlterTable
ALTER TABLE "cleaners" ADD COLUMN     "wingId" TEXT;

-- AlterTable
ALTER TABLE "electricity_bills" ADD COLUMN     "wingId" TEXT;

-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "wingId" TEXT;

-- AlterTable
ALTER TABLE "flats" ADD COLUMN     "unitType" "UnitType" NOT NULL DEFAULT 'FLAT';

-- AlterTable
ALTER TABLE "floors" ADD COLUMN     "wingId" TEXT;

-- CreateTable
CREATE TABLE "wings" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wings_buildingId_name_key" ON "wings"("buildingId", "name");

-- AddForeignKey
ALTER TABLE "floors" ADD CONSTRAINT "floors_wingId_fkey" FOREIGN KEY ("wingId") REFERENCES "wings"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_wingId_fkey" FOREIGN KEY ("wingId") REFERENCES "wings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "electricity_bills" ADD CONSTRAINT "electricity_bills_wingId_fkey" FOREIGN KEY ("wingId") REFERENCES "wings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cleaners" ADD CONSTRAINT "cleaners_wingId_fkey" FOREIGN KEY ("wingId") REFERENCES "wings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wings" ADD CONSTRAINT "wings_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "buildings"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same as every other table: no access through Supabase's public API, only via Prisma.
ALTER TABLE "wings" ENABLE ROW LEVEL SECURITY;
