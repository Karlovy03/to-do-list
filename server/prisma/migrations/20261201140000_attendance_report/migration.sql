-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AbsenceKind" ADD VALUE 'BUSINESS_TRIP';
ALTER TYPE "AbsenceKind" ADD VALUE 'CHILD_CARE';
ALTER TYPE "AbsenceKind" ADD VALUE 'MOBILIZED';
ALTER TYPE "AbsenceKind" ADD VALUE 'OTHER';

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "staffCount" INTEGER;

