/*
  Warnings:

  - You are about to drop the column `is_deleted` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `latitude` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `longitude` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `password` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `photo` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `qr_code` on the `User` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[qr_code]` on the table `Membership` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `final_price` to the `Membership` table without a default value. This is not possible if the table is not empty.
  - Added the required column `join_date` to the `Membership` table without a default value. This is not possible if the table is not empty.
  - Added the required column `membership_plan_id` to the `Membership` table without a default value. This is not possible if the table is not empty.
  - Added the required column `qr_code` to the `Membership` table without a default value. This is not possible if the table is not empty.
  - Added the required column `sales_type` to the `Membership` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "public"."Membership_user_id_key";

-- DropIndex
DROP INDEX "public"."User_qr_code_key";

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "additional_fee" DOUBLE PRECISION,
ADD COLUMN     "discount_amount" DOUBLE PRECISION,
ADD COLUMN     "discount_percent" DOUBLE PRECISION,
ADD COLUMN     "extra_duration_days" INTEGER,
ADD COLUMN     "extra_session" INTEGER,
ADD COLUMN     "final_price" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "join_date" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "membership_plan_id" INTEGER NOT NULL,
ADD COLUMN     "note" TEXT,
ADD COLUMN     "qr_code" TEXT NOT NULL,
ADD COLUMN     "referral_by_sales" TEXT,
ADD COLUMN     "sales_type" TEXT NOT NULL,
ALTER COLUMN "is_active" SET DEFAULT true;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "is_deleted",
DROP COLUMN "latitude",
DROP COLUMN "longitude",
DROP COLUMN "password",
DROP COLUMN "photo",
DROP COLUMN "qr_code",
ADD COLUMN     "date_of_birth" TIMESTAMP(3),
ADD COLUMN     "emergency_contact_name" TEXT,
ADD COLUMN     "emergency_contact_phone" TEXT,
ADD COLUMN     "nik_passport" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "photo_url" TEXT,
ALTER COLUMN "role" DROP DEFAULT;

-- CreateTable
CREATE TABLE "MembershipPlan" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "duration_value" INTEGER NOT NULL,
    "duration_unit" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "category" TEXT NOT NULL,
    "loyalty_point" INTEGER NOT NULL,
    "description" TEXT,
    "access_type" TEXT NOT NULL,
    "class_access_type" TEXT NOT NULL,
    "max_session" INTEGER,
    "allow_unlimited_session" BOOLEAN NOT NULL,
    "available_from" TIMESTAMP(3),
    "available_until" TIMESTAMP(3),
    "quota_max_sold" INTEGER,
    "always_available" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "MembershipPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipPlanSchedule" (
    "id" SERIAL NOT NULL,
    "membership_plan_id" INTEGER NOT NULL,
    "day_of_week" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "MembershipPlanSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipCheckinLog" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "membership_id" INTEGER NOT NULL,
    "checkin_time" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "MembershipCheckinLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Membership_qr_code_key" ON "Membership"("qr_code");

-- AddForeignKey
ALTER TABLE "MembershipPlanSchedule" ADD CONSTRAINT "MembershipPlanSchedule_membership_plan_id_fkey" FOREIGN KEY ("membership_plan_id") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_membership_plan_id_fkey" FOREIGN KEY ("membership_plan_id") REFERENCES "MembershipPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipCheckinLog" ADD CONSTRAINT "MembershipCheckinLog_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipCheckinLog" ADD CONSTRAINT "MembershipCheckinLog_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "Membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
