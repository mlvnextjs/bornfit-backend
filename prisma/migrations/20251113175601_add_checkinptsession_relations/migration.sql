-- CreateTable
CREATE TABLE "CheckinPTSession" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "ptsession_id" INTEGER NOT NULL,
    "checkin_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckinPTSession_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "CheckinPTSession" ADD CONSTRAINT "CheckinPTSession_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckinPTSession" ADD CONSTRAINT "CheckinPTSession_ptsession_id_fkey" FOREIGN KEY ("ptsession_id") REFERENCES "PersonalTrainerSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
