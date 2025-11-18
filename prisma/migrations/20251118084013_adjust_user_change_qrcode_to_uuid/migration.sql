/*
  Warnings:

  - Changed the type of `qr_code` on the `User` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- AlterTable
ALTER TABLE "User" DROP COLUMN "qr_code",
ADD COLUMN     "qr_code" UUID NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_qr_code_key" ON "User"("qr_code");
