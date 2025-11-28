/*
  Warnings:

  - You are about to drop the `Checkin` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `CheckinPTSession` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Class` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ClassAttendance` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `EventPlan` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Membership` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MembershipCheckinLog` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MembershipPlan` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `MembershipPlanSchedule` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PTSessionBooking` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PTSessionPlan` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PersonalTrainerSession` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."Checkin" DROP CONSTRAINT "Checkin_user_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."CheckinPTSession" DROP CONSTRAINT "CheckinPTSession_ptsession_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."CheckinPTSession" DROP CONSTRAINT "CheckinPTSession_user_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Class" DROP CONSTRAINT "Class_event_plan_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Class" DROP CONSTRAINT "Class_instructor_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."ClassAttendance" DROP CONSTRAINT "ClassAttendance_class_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."ClassAttendance" DROP CONSTRAINT "ClassAttendance_member_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Membership" DROP CONSTRAINT "Membership_membership_plan_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Membership" DROP CONSTRAINT "Membership_referral_user_member_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Membership" DROP CONSTRAINT "Membership_referral_user_staff_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."Membership" DROP CONSTRAINT "Membership_user_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."MembershipCheckinLog" DROP CONSTRAINT "MembershipCheckinLog_membership_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."MembershipCheckinLog" DROP CONSTRAINT "MembershipCheckinLog_user_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."MembershipPlanSchedule" DROP CONSTRAINT "MembershipPlanSchedule_membership_plan_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PTSessionBooking" DROP CONSTRAINT "PTSessionBooking_personal_trainer_session_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PTSessionBooking" DROP CONSTRAINT "PTSessionBooking_pt_session_plan_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PTSessionBooking" DROP CONSTRAINT "PTSessionBooking_user_member_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PersonalTrainerSession" DROP CONSTRAINT "PersonalTrainerSession_pt_session_plan_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PersonalTrainerSession" DROP CONSTRAINT "PersonalTrainerSession_user_member_id_fkey";

-- DropForeignKey
ALTER TABLE "public"."PersonalTrainerSession" DROP CONSTRAINT "PersonalTrainerSession_user_pt_id_fkey";

-- DropTable
DROP TABLE "public"."Checkin";

-- DropTable
DROP TABLE "public"."CheckinPTSession";

-- DropTable
DROP TABLE "public"."Class";

-- DropTable
DROP TABLE "public"."ClassAttendance";

-- DropTable
DROP TABLE "public"."EventPlan";

-- DropTable
DROP TABLE "public"."Membership";

-- DropTable
DROP TABLE "public"."MembershipCheckinLog";

-- DropTable
DROP TABLE "public"."MembershipPlan";

-- DropTable
DROP TABLE "public"."MembershipPlanSchedule";

-- DropTable
DROP TABLE "public"."PTSessionBooking";

-- DropTable
DROP TABLE "public"."PTSessionPlan";

-- DropTable
DROP TABLE "public"."PersonalTrainerSession";

-- DropTable
DROP TABLE "public"."User";

-- DropEnum
DROP TYPE "public"."PTSessionStatus";

-- CreateTable
CREATE TABLE "user" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "password" TEXT,
    "phone" TEXT,
    "role" TEXT NOT NULL,
    "date_of_birth" TIMESTAMP(3),
    "nik_passport" TEXT,
    "emergency_contact_name" TEXT,
    "emergency_contact_phone" TEXT,
    "photo" TEXT,
    "qr_code" UUID NOT NULL,
    "latitude" DOUBLE PRECISION DEFAULT 0,
    "longitude" DOUBLE PRECISION DEFAULT 0,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plan" (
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
    "level" INTEGER NOT NULL,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "membership_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_plan_schedule" (
    "id" SERIAL NOT NULL,
    "membership_plan_id" INTEGER NOT NULL,
    "day_of_week" TEXT NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "membership_plan_schedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "membership_plan_id" INTEGER NOT NULL,
    "referral_user_member_id" INTEGER,
    "referral_user_staff_id" INTEGER,
    "start_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_date" TIMESTAMP(3) NOT NULL DEFAULT (now() + interval '1 day'),
    "sales_type" TEXT NOT NULL,
    "additional_fee" DOUBLE PRECISION,
    "discount_type" TEXT,
    "discount_amount" DOUBLE PRECISION,
    "discount_percent" DOUBLE PRECISION,
    "extra_duration_days" INTEGER,
    "extra_session" INTEGER,
    "note" TEXT,
    "final_price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "previous_membership_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_checkin_log" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "membership_id" INTEGER NOT NULL,
    "checkin_time" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION DEFAULT 0,
    "longitude" DOUBLE PRECISION DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "membership_checkin_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "checkin_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latitude" DOUBLE PRECISION DEFAULT 0,
    "longitude" DOUBLE PRECISION DEFAULT 0,

    CONSTRAINT "checkin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_pt_session" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "ptsession_id" INTEGER NOT NULL,
    "checkin_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latitude" DOUBLE PRECISION DEFAULT 0,
    "longitude" DOUBLE PRECISION DEFAULT 0,

    CONSTRAINT "checkin_pt_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pt_session_plan" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "duration" INTEGER,
    "duration_value" INTEGER NOT NULL,
    "duration_unit" TEXT NOT NULL,
    "max_session" INTEGER NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "minutes_per_session" INTEGER NOT NULL DEFAULT 60,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_by" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "pt_session_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "personal_trainer_session" (
    "id" SERIAL NOT NULL,
    "pt_session_plan_id" INTEGER NOT NULL,
    "user_member_id" INTEGER NOT NULL,
    "user_pt_id" INTEGER NOT NULL,
    "join_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "start_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_date" TIMESTAMP(3) NOT NULL DEFAULT (now() + interval '1 day'),
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_by" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT,
    "remaining_session" INTEGER,
    "qr_code" TEXT,
    "booking_start" TIMESTAMP(3),
    "booking_end" TIMESTAMP(3),

    CONSTRAINT "personal_trainer_session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pt_session_booking" (
    "id" SERIAL NOT NULL,
    "user_member_id" INTEGER NOT NULL,
    "pt_session_plan_id" INTEGER NOT NULL,
    "personal_trainer_session_id" INTEGER NOT NULL,
    "booking_time" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_by" TEXT,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "pt_session_booking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_plan" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "access_type" TEXT NOT NULL,
    "max_visitor" INTEGER NOT NULL DEFAULT 0,
    "minutes_per_session" INTEGER NOT NULL,
    "description" TEXT,
    "unlimited_monthly_session" BOOLEAN NOT NULL DEFAULT false,
    "monthly_limit" INTEGER NOT NULL DEFAULT 0,
    "unlimited_daily_session" BOOLEAN NOT NULL DEFAULT false,
    "daily_limit" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "event_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class" (
    "id" SERIAL NOT NULL,
    "event_plan_id" INTEGER NOT NULL,
    "instructor_id" INTEGER NOT NULL,
    "name" TEXT,
    "class_date" TIMESTAMP(3) NOT NULL,
    "start_time" TIMESTAMP(3) NOT NULL,
    "end_time" TIMESTAMP(3),
    "class_type" TEXT NOT NULL,
    "total_manual_checkin" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "class_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "class_attendance" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "member_id" INTEGER NOT NULL,
    "checked_in_at" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "class_attendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "user_qr_code_key" ON "user"("qr_code");

-- AddForeignKey
ALTER TABLE "membership_plan_schedule" ADD CONSTRAINT "membership_plan_schedule_membership_plan_id_fkey" FOREIGN KEY ("membership_plan_id") REFERENCES "membership_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_membership_plan_id_fkey" FOREIGN KEY ("membership_plan_id") REFERENCES "membership_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_referral_user_member_id_fkey" FOREIGN KEY ("referral_user_member_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership" ADD CONSTRAINT "membership_referral_user_staff_id_fkey" FOREIGN KEY ("referral_user_staff_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_checkin_log" ADD CONSTRAINT "membership_checkin_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_checkin_log" ADD CONSTRAINT "membership_checkin_log_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin" ADD CONSTRAINT "checkin_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_pt_session" ADD CONSTRAINT "checkin_pt_session_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_pt_session" ADD CONSTRAINT "checkin_pt_session_ptsession_id_fkey" FOREIGN KEY ("ptsession_id") REFERENCES "personal_trainer_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_trainer_session" ADD CONSTRAINT "personal_trainer_session_pt_session_plan_id_fkey" FOREIGN KEY ("pt_session_plan_id") REFERENCES "pt_session_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_trainer_session" ADD CONSTRAINT "personal_trainer_session_user_member_id_fkey" FOREIGN KEY ("user_member_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "personal_trainer_session" ADD CONSTRAINT "personal_trainer_session_user_pt_id_fkey" FOREIGN KEY ("user_pt_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pt_session_booking" ADD CONSTRAINT "pt_session_booking_user_member_id_fkey" FOREIGN KEY ("user_member_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pt_session_booking" ADD CONSTRAINT "pt_session_booking_pt_session_plan_id_fkey" FOREIGN KEY ("pt_session_plan_id") REFERENCES "pt_session_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pt_session_booking" ADD CONSTRAINT "pt_session_booking_personal_trainer_session_id_fkey" FOREIGN KEY ("personal_trainer_session_id") REFERENCES "personal_trainer_session"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class" ADD CONSTRAINT "class_event_plan_id_fkey" FOREIGN KEY ("event_plan_id") REFERENCES "event_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class" ADD CONSTRAINT "class_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_attendance" ADD CONSTRAINT "class_attendance_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_attendance" ADD CONSTRAINT "class_attendance_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
