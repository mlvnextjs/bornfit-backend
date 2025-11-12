-- AlterTable
ALTER TABLE "PTSessionPlan" ADD COLUMN     "created_by" TEXT,
ADD COLUMN     "updated_by" TEXT;

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ADD COLUMN     "created_by" TEXT,
ADD COLUMN     "updated_by" TEXT;
