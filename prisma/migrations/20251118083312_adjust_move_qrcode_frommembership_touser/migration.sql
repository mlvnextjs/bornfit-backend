/*
  Warnings:

  - You are about to drop the column `qr_code` on the `Membership` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[qr_code]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `qr_code` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "public"."Membership_qr_code_key";

-- AlterTable
ALTER TABLE "Membership" DROP COLUMN "qr_code";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "qr_code" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_qr_code_key" ON "User"("qr_code");
