/*
  Warnings:

  - You are about to drop the column `referral_user_id` on the `Membership` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."Membership" DROP CONSTRAINT "Membership_referral_user_id_fkey";

-- AlterTable
ALTER TABLE "Membership" DROP COLUMN "referral_user_id",
ADD COLUMN     "referral_user_member_id" INTEGER,
ADD COLUMN     "referral_user_staff_id" INTEGER,
ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "PersonalTrainerSession" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_referral_user_member_id_fkey" FOREIGN KEY ("referral_user_member_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_referral_user_staff_id_fkey" FOREIGN KEY ("referral_user_staff_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
