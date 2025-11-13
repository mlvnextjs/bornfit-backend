-- AlterTable
ALTER TABLE "PTSessionBooking" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PTSessionPlan" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ADD COLUMN     "is_deleted" BOOLEAN NOT NULL DEFAULT false;
