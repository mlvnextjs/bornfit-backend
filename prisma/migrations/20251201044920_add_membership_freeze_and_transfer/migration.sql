-- AlterTable
ALTER TABLE "membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- CreateTable
CREATE TABLE "membership_freeze" (
    "id" SERIAL NOT NULL,
    "membership_id" INTEGER NOT NULL,
    "freeze_at" TIMESTAMP(3) NOT NULL,
    "unfreeze_at" TIMESTAMP(3),
    "fee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reason" TEXT,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "membership_freeze_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_transfer" (
    "id" SERIAL NOT NULL,
    "from_membership_id" INTEGER NOT NULL,
    "to_membership_id" INTEGER,
    "from_user_id" INTEGER NOT NULL,
    "to_user_id" INTEGER NOT NULL,
    "transfer_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reason" TEXT,
    "status" TEXT NOT NULL,
    "approved_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" TEXT,

    CONSTRAINT "membership_transfer_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "membership_freeze" ADD CONSTRAINT "membership_freeze_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_transfer" ADD CONSTRAINT "membership_transfer_from_membership_id_fkey" FOREIGN KEY ("from_membership_id") REFERENCES "membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_transfer" ADD CONSTRAINT "membership_transfer_to_membership_id_fkey" FOREIGN KEY ("to_membership_id") REFERENCES "membership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_transfer" ADD CONSTRAINT "membership_transfer_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_transfer" ADD CONSTRAINT "membership_transfer_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
