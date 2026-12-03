-- Phase 1: gate register + staff roles. Additive only.
-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('CLEANER', 'WATCHMAN', 'GARDENER', 'LIFT_OPERATOR', 'OTHER');

-- CreateEnum
CREATE TYPE "VisitorType" AS ENUM ('GUEST', 'DELIVERY', 'CAB', 'SERVICE', 'OTHER');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'WATCHMAN';

-- AlterTable
ALTER TABLE "cleaners" ADD COLUMN     "role" "StaffRole" NOT NULL DEFAULT 'CLEANER';

-- CreateTable
CREATE TABLE "visitor_entries" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "type" "VisitorType" NOT NULL DEFAULT 'GUEST',
    "flatId" TEXT,
    "vehicleNo" TEXT,
    "peopleCount" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "inAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "outAt" TIMESTAMP(3),
    "recordedById" TEXT,
    "exitedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visitor_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "visitor_entries_buildingId_inAt_idx" ON "visitor_entries"("buildingId", "inAt");

-- CreateIndex
CREATE INDEX "visitor_entries_buildingId_outAt_idx" ON "visitor_entries"("buildingId", "outAt");

-- AddForeignKey
ALTER TABLE "visitor_entries" ADD CONSTRAINT "visitor_entries_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "buildings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_entries" ADD CONSTRAINT "visitor_entries_flatId_fkey" FOREIGN KEY ("flatId") REFERENCES "flats"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_entries" ADD CONSTRAINT "visitor_entries_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitor_entries" ADD CONSTRAINT "visitor_entries_exitedById_fkey" FOREIGN KEY ("exitedById") REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Same as every other table: no access through Supabase's public API, only via Prisma.
ALTER TABLE "visitor_entries" ENABLE ROW LEVEL SECURITY;
