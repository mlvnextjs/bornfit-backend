-- DropForeignKey
ALTER TABLE "class" DROP CONSTRAINT "class_instructor_id_fkey";

-- AlterTable
ALTER TABLE "class" ADD COLUMN     "trainer_id" INTEGER,
ALTER COLUMN "instructor_id" DROP NOT NULL;

-- AlterTable
ALTER TABLE "membership" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AlterTable
ALTER TABLE "personal_trainer_session" ALTER COLUMN "end_date" SET DEFAULT (now() + interval '1 day');

-- AddForeignKey
ALTER TABLE "class" ADD CONSTRAINT "class_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class" ADD CONSTRAINT "class_trainer_id_fkey" FOREIGN KEY ("trainer_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
