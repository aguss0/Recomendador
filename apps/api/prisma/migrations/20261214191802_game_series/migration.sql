-- AlterTable
ALTER TABLE "Game" ADD COLUMN     "originalExternalId" TEXT,
ADD COLUMN     "series" TEXT[] DEFAULT ARRAY[]::TEXT[];
