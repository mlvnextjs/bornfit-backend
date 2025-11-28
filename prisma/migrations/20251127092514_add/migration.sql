/*
  Warnings:

  - The values [aktif,selesai,batal] on the enum `PTSessionStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "PTSessionStatus_new" AS ENUM ('active', 'expired', 'pending');
ALTER TABLE "public"."PersonalTrainerSession" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "status" TYPE "PTSessionStatus_new" USING ("status"::text::"PTSessionStatus_new");
ALTER TYPE "PTSessionStatus" RENAME TO "PTSessionStatus_old";
ALTER TYPE "PTSessionStatus_new" RENAME TO "PTSessionStatus";
DROP TYPE "public"."PTSessionStatus_old";
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "status" SET DEFAULT 'active';
COMMIT;

-- AlterTable
ALTER TABLE "Membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "status" SET DEFAULT 'active',
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');
