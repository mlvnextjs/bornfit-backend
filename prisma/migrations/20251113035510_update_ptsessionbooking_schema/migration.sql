/*
  Warnings:

  - You are about to drop the column `user_id` on the `PTSessionBooking` table. All the data in the column will be lost.
  - Added the required column `user_member_id` to the `PTSessionBooking` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "public"."PTSessionBooking" DROP CONSTRAINT "PTSessionBooking_user_id_fkey";

-- AlterTable
ALTER TABLE "PTSessionBooking" DROP COLUMN "user_id",
ADD COLUMN     "user_member_id" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "PTSessionBooking" ADD CONSTRAINT "PTSessionBooking_user_member_id_fkey" FOREIGN KEY ("user_member_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
