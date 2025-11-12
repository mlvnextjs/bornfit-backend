-- CreateEnum
CREATE TYPE "PTSessionStatus" AS ENUM ('aktif', 'selesai', 'batal');

-- CreateTable
CREATE TABLE "PersonalTrainerSession" (
    "id" SERIAL NOT NULL,
    "pt_session_plan_id" INTEGER NOT NULL,
    "user_member_id" INTEGER NOT NULL,
    "user_pt_id" INTEGER NOT NULL,
    "join_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "PTSessionStatus" NOT NULL DEFAULT 'aktif',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalTrainerSession_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "PersonalTrainerSession" ADD CONSTRAINT "PersonalTrainerSession_pt_session_plan_id_fkey" FOREIGN KEY ("pt_session_plan_id") REFERENCES "PTSessionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalTrainerSession" ADD CONSTRAINT "PersonalTrainerSession_user_member_id_fkey" FOREIGN KEY ("user_member_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalTrainerSession" ADD CONSTRAINT "PersonalTrainerSession_user_pt_id_fkey" FOREIGN KEY ("user_pt_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
