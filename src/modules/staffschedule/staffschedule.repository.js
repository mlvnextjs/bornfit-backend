import prisma from '../../config/database.js';

/**
 * Create new staff schedule
 */
export async function createStaffSchedule(data) {
  return await prisma.staffSchedule.create({
    data: {
      staff_id: data.staff_id,
      schedule_date: new Date(data.schedule_date),
      start_time: new Date(data.start_time),
      end_time: new Date(data.end_time),
      schedule_type: data.schedule_type,
      related_class_id: data.related_class_id || null,
      related_pt_session_id: data.related_pt_session_id || null,
      title: data.title || null,
      notes: data.notes || null,
      status: data.status || 'scheduled',
      is_recurring: data.is_recurring || false,
      recurrence_pattern: data.recurrence_pattern || null,
      created_at: data.created_at || new Date(),
      created_by: data.created_by || null,
      updated_at: data.updated_at || new Date(),
      updated_by: data.updated_by || null,
    },
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });
}

/**
 * Find all staff schedules with pagination
 */
export async function findAllStaffSchedules(page = 1, limit = 50, filters = {}) {
  const skip = (page - 1) * limit;
  
  const where = {};
  
  if (filters.staff_id) {
    where.staff_id = Number(filters.staff_id);
  }
  
  if (filters.schedule_type) {
    where.schedule_type = filters.schedule_type;
  }
  
  if (filters.status) {
    where.status = filters.status;
  }
  
  if (filters.start_date && filters.end_date) {
    where.schedule_date = {
      gte: new Date(filters.start_date),
      lte: new Date(filters.end_date),
    };
  } else if (filters.start_date) {
    where.schedule_date = {
      gte: new Date(filters.start_date),
    };
  } else if (filters.end_date) {
    where.schedule_date = {
      lte: new Date(filters.end_date),
    };
  }
  
  const [schedules, total] = await Promise.all([
    prisma.staffSchedule.findMany({
      where,
      skip,
      take: limit,
      orderBy: [
        { schedule_date: 'asc' },
        { start_time: 'asc' },
      ],
      include: {
        staff: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            photo: true,
          },
        },
      },
    }),
    prisma.staffSchedule.count({ where }),
  ]);
  
  return {
    schedules,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * Find schedule by ID
 */
export async function findStaffScheduleById(id) {
  return await prisma.staffSchedule.findUnique({
    where: { id: Number(id) },
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });
}

/**
 * Find schedules by staff ID
 */
export async function findStaffSchedulesByStaffId(staffId, startDate = null, endDate = null) {
  const where = {
    staff_id: Number(staffId),
  };
  
  if (startDate && endDate) {
    where.schedule_date = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    };
  } else if (startDate) {
    where.schedule_date = {
      gte: new Date(startDate),
    };
  } else if (endDate) {
    where.schedule_date = {
      lte: new Date(endDate),
    };
  }
  
  return await prisma.staffSchedule.findMany({
    where,
    orderBy: [
      { schedule_date: 'asc' },
      { start_time: 'asc' },
    ],
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });
}

/**
 * Find schedules by date range (for calendar view)
 */
export async function findStaffSchedulesByDateRange(startDate, endDate, staffIds = null) {
  const where = {
    schedule_date: {
      gte: new Date(startDate),
      lte: new Date(endDate),
    },
  };
  
  if (staffIds && Array.isArray(staffIds) && staffIds.length > 0) {
    where.staff_id = {
      in: staffIds.map(id => Number(id)),
    };
  }
  
  return await prisma.staffSchedule.findMany({
    where,
    orderBy: [
      { schedule_date: 'asc' },
      { start_time: 'asc' },
    ],
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });
}

/**
 * Update staff schedule
 */
export async function updateStaffSchedule(id, data) {
  const updateData = {};
  
  if (data.staff_id !== undefined) updateData.staff_id = data.staff_id;
  if (data.schedule_date !== undefined) updateData.schedule_date = new Date(data.schedule_date);
  if (data.start_time !== undefined) updateData.start_time = new Date(data.start_time);
  if (data.end_time !== undefined) updateData.end_time = new Date(data.end_time);
  if (data.schedule_type !== undefined) updateData.schedule_type = data.schedule_type;
  if (data.related_class_id !== undefined) updateData.related_class_id = data.related_class_id;
  if (data.related_pt_session_id !== undefined) updateData.related_pt_session_id = data.related_pt_session_id;
  if (data.title !== undefined) updateData.title = data.title;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.is_recurring !== undefined) updateData.is_recurring = data.is_recurring;
  if (data.recurrence_pattern !== undefined) updateData.recurrence_pattern = data.recurrence_pattern;
  if (data.updated_by !== undefined) updateData.updated_by = data.updated_by;
  
  updateData.updated_at = new Date();
  
  return await prisma.staffSchedule.update({
    where: { id: Number(id) },
    data: updateData,
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });
}

/**
 * Delete staff schedule
 */
export async function deleteStaffSchedule(id) {
  return await prisma.staffSchedule.delete({
    where: { id: Number(id) },
  });
}

/**
 * Get all staff members (instructors and PTs)
 */
export async function getAllStaffMembers() {
  return await prisma.user.findMany({
    where: {
      role: {
        in: ['pt', 'staff', 'admin', 'trainer', 'instructor'],
      },
      is_deleted: false,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      photo: true,
    },
    orderBy: {
      name: 'asc',
    },
  });
}

/**
 * Get combined schedule (manual + PT sessions + classes)
 * Returns all schedules in unified format for calendar view
 */
export async function getCombinedSchedule(startDate, endDate, staffIds = null) {
  // Parse as UTC to avoid timezone conversion
  const start = new Date(startDate + 'T00:00:00.000Z');
  const end = new Date(endDate + 'T23:59:59.999Z');
  const where = {};
  
  if (staffIds && Array.isArray(staffIds) && staffIds.length > 0) {
    where.staff_id = {
      in: staffIds.map(id => Number(id)),
    };
  }
  
  // 1. Get manual schedules
  const manualSchedules = await prisma.staffSchedule.findMany({
    where: {
      ...where,
      start_time: {
        gte: start,
        lte: end,
      },
    },
    include: {
      staff: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
    },
  });

  // 2. Get PT Session Bookings
  const ptBookingWhere = {
    booking_time: {
      gte: start,
      lte: end,
    },
    status: {
      not: 'cancelled',
    },
  };
  
  // Add staff filter for PT sessions if specified
  if (staffIds && Array.isArray(staffIds) && staffIds.length > 0) {
    ptBookingWhere.personal_trainer_session = {
      user_pt_id: {
        in: staffIds.map(id => Number(id)),
      },
    };
  }
  
  const ptBookings = await prisma.pTSessionBooking.findMany({
    where: ptBookingWhere,
    include: {
      personal_trainer_session: {
        include: {
          user_pt: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              photo: true,
            },
          },
          user_member: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          pt_session_plan: {
            select: {
              id: true,
              name: true,
              minutes_per_session: true,
            },
          },
        },
      },
    },
  });

  // 3. Get Class Sessions
  const classWhere = {
    start_time: {
      gte: start,
      lte: end,
    },
    is_recurring: false,
  };
  
  // Add instructor filter for classes if specified
  if (staffIds && Array.isArray(staffIds) && staffIds.length > 0) {
    classWhere.instructor_id = {
      in: staffIds.map(id => Number(id)),
    };
  }
  
  const classes = await prisma.class.findMany({
    where: classWhere,
    include: {
      instructor: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          photo: true,
        },
      },
      event_plan: {
        select: {
          id: true,
          name: true,
          minutes_per_session: true,
          max_visitor: true,
        },
      },
      attendances: {
        where: {
          status: {
            in: ['booked', 'checked_in'],
          },
        },
      },
    },
  });

  // Transform to unified format
  const result = [];

  // Add manual schedules
  manualSchedules.forEach(schedule => {
    // Skip if staff relation is missing
    if (!schedule.staff) {
      console.warn(`Manual schedule ${schedule.id} has no staff relation`);
      return;
    }
    
    result.push({
      id: `manual-${schedule.id}`,
      source: 'manual',
      source_id: schedule.id,
      staff_id: schedule.staff_id,
      staff_name: schedule.staff.name,
      staff_email: schedule.staff.email,
      staff_role: schedule.staff.role,
      staff_photo: schedule.staff.photo,
      schedule_date: schedule.schedule_date,
      start_time: schedule.start_time,
      end_time: schedule.end_time,
      title: schedule.title || schedule.schedule_type,
      description: schedule.notes,
      type: schedule.schedule_type,
      status: schedule.status,
      color: getScheduleColor(schedule.schedule_type),
    });
  });

  // Add PT Session Bookings
  ptBookings.forEach(booking => {
    // Skip if required relations are missing
    if (!booking.personal_trainer_session || 
        !booking.personal_trainer_session.user_pt || 
        !booking.personal_trainer_session.user_member || 
        !booking.personal_trainer_session.pt_session_plan) {
      console.warn(`PT booking ${booking.id} has missing relations`);
      return;
    }
    
    const pt = booking.personal_trainer_session.user_pt;
    const member = booking.personal_trainer_session.user_member;
    const plan = booking.personal_trainer_session.pt_session_plan;
    
    const startTime = new Date(booking.booking_time);
    const endTime = new Date(startTime.getTime() + (plan.minutes_per_session * 60000));
    
    result.push({
      id: `pt-${booking.id}`,
      source: 'pt_session',
      source_id: booking.id,
      staff_id: pt.id,
      staff_name: pt.name,
      staff_email: pt.email,
      staff_role: pt.role,
      staff_photo: pt.photo,
      schedule_date: startTime,
      start_time: startTime,
      end_time: endTime,
      title: `PT: ${plan.name}`,
      description: `Member: ${member.name}`,
      type: 'pt_session',
      status: booking.status,
      color: '#10b981', // green
      member_name: member.name,
      member_email: member.email,
      plan_name: plan.name,
    });
  });

  // Add Class Sessions
  classes.forEach(cls => {
    // Skip if required relations are missing
    if (!cls.instructor || !cls.event_plan) {
      console.warn(`Class ${cls.id} has missing relations`);
      return;
    }
    
    const instructor = cls.instructor;
    
    result.push({
      id: `class-${cls.id}`,
      source: 'class',
      source_id: cls.id,
      staff_id: instructor.id,
      staff_name: instructor.name,
      staff_email: instructor.email,
      staff_role: instructor.role,
      staff_photo: instructor.photo,
      schedule_date: cls.class_date,
      start_time: cls.start_time,
      end_time: cls.end_time,
      title: `Class: ${cls.event_plan.name}`,
      description: `${cls.attendances.length}/${cls.event_plan.max_visitor} attendees`,
      type: 'class',
      status: 'scheduled',
      color: '#3b82f6', // blue
      class_name: cls.event_plan.name,
      attendances_count: cls.attendances.length,
      max_visitor: cls.event_plan.max_visitor,
    });
  });

  // Sort by start time
  result.sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  return result;
}

/**
 * Helper function to get color based on schedule type
 */
function getScheduleColor(type) {
  const colors = {
    class: '#3b82f6',        // blue
    pt_session: '#10b981',   // green
    available: '#6b7280',    // gray
    unavailable: '#ef4444',  // red
    break: '#f59e0b',        // yellow
  };
  return colors[type] || '#6b7280';
}
