/*
  Warnings:

  - Added the required column `duration_unit` to the `PTSessionPlan` table without a default value. This is not possible if the table is not empty.
  - Added the required column `duration_value` to the `PTSessionPlan` table without a default value. This is not possible if the table is not empty.
  - Added the required column `end_date` to the `PersonalTrainerSession` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "PTSessionPlan" ADD COLUMN     "duration_unit" TEXT NOT NULL,
ADD COLUMN     "duration_value" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ADD COLUMN     "end_date" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "start_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
