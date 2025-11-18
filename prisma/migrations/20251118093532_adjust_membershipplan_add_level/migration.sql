/*
  Warnings:

  - Added the required column `level` to the `MembershipPlan` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "MembershipPlan" ADD COLUMN     "level" INTEGER NOT NULL;
