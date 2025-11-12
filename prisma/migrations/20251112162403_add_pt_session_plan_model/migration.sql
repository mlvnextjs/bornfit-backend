-- CreateTable
CREATE TABLE "PTSessionPlan" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "duration" INTEGER NOT NULL,
    "max_session" INTEGER NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "minutes_per_session" INTEGER NOT NULL DEFAULT 60,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PTSessionPlan_pkey" PRIMARY KEY ("id")
);
