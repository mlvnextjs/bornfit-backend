/*
  Warnings:

  - You are about to drop the column `referral_by_sales` on the `Membership` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Membership" DROP COLUMN "referral_by_sales",
ADD COLUMN     "referral_user_id" INTEGER;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_referral_user_id_fkey" FOREIGN KEY ("referral_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
