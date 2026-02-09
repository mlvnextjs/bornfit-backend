-- AlterTable: Add waiting_list_position column to class_attendance table
ALTER TABLE "class_attendance" ADD COLUMN "waiting_list_position" INTEGER;

-- Update comment for status column to include waiting_list
COMMENT ON COLUMN "class_attendance"."status" IS 'Status: booked, checked_in, cancelled, waiting_list';

-- Create index on waiting_list_position for better query performance
CREATE INDEX "class_attendance_waiting_list_position_idx" ON "class_attendance"("waiting_list_position") WHERE "waiting_list_position" IS NOT NULL;

-- Create index on class_id and status for better query performance when fetching waiting list
CREATE INDEX "class_attendance_class_status_idx" ON "class_attendance"("class_id", "status");
