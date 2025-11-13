-- CreateTable
CREATE TABLE "PTSessionBooking" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "pt_session_plan_id" INTEGER NOT NULL,
    "personal_trainer_session_id" INTEGER NOT NULL,
    "booking_time" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "PTSessionBooking_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PTSessionBooking" ADD CONSTRAINT "PTSessionBooking_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PTSessionBooking" ADD CONSTRAINT "PTSessionBooking_pt_session_plan_id_fkey" FOREIGN KEY ("pt_session_plan_id") REFERENCES "PTSessionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PTSessionBooking" ADD CONSTRAINT "PTSessionBooking_personal_trainer_session_id_fkey" FOREIGN KEY ("personal_trainer_session_id") REFERENCES "PersonalTrainerSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
