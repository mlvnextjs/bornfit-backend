import prisma from '../../../config/database.js';

export const ptSessionReportRepository = {
  // Get all PT session bookings
  async getPTSessionBookings(filters = {}) {
    const {
      start_date,
      end_date,
      user_member_id,
      user_pt_id,
      pt_session_plan_id,
      status
    } = filters;

    let where = {
      is_deleted: false
    };

    if (user_member_id) {
      where.user_member_id = Number(user_member_id);
    }

    if (pt_session_plan_id) {
      where.pt_session_plan_id = Number(pt_session_plan_id);
    }

    if (status) {
      where.status = status;
    }

    // Filter by PT (trainer)
    if (user_pt_id) {
      where.personal_trainer_session = {
        user_pt_id: Number(user_pt_id)
      };
    }

    // Filter by start_date (booking_time >= start_date)
    if (start_date) {
      where.booking_time = {
        ...where.booking_time,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (booking_time <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.booking_time = {
        ...where.booking_time,
        lte: endDateTime
      };
    }

    const bookings = await prisma.pTSessionBooking.findMany({
      where,
      include: {
        user_member: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        pt_session_plan: {
          select: {
            id: true,
            name: true,
            price: true,
            max_session: true,
            minutes_per_session: true
          }
        },
        personal_trainer_session: {
          include: {
            user_pt: {
              select: {
                id: true,
                name: true,
                email: true,
                qr_code: true
              }
            }
          }
        }
      },
      orderBy: {
        booking_time: 'desc'
      }
    });

    return bookings;
  },

  // Get PT session attendance (checkin PT sessions)
  async getPTSessionAttendance(filters = {}) {
    const {
      start_date,
      end_date,
      user_id,
      ptsession_id
    } = filters;

    let where = {};

    if (user_id) {
      where.user_id = Number(user_id);
    }

    if (ptsession_id) {
      where.ptsession_id = Number(ptsession_id);
    }

    // Filter by start_date
    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const attendance = await prisma.checkinPTSession.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        ptsession: {
          include: {
            pt_session_plan: {
              select: {
                id: true,
                name: true,
                minutes_per_session: true
              }
            },
            user_pt: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            user_member: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      },
      orderBy: {
        checkin_time: 'desc'
      }
    });

    return attendance;
  },

  // Get PT sessions (active, expired, pending)
  async getPTSessions(filters = {}) {
    const {
      start_date,
      end_date,
      user_member_id,
      user_pt_id,
      pt_session_plan_id,
      status
    } = filters;

    let where = {
      is_deleted: false
    };

    if (user_member_id) {
      where.user_member_id = Number(user_member_id);
    }

    if (user_pt_id) {
      where.user_pt_id = Number(user_pt_id);
    }

    if (pt_session_plan_id) {
      where.pt_session_plan_id = Number(pt_session_plan_id);
    }

    if (status) {
      where.status = status;
    }

    // Filter by start_date (created_at >= start_date)
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (created_at <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const sessions = await prisma.personalTrainerSession.findMany({
      where,
      include: {
        user_member: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        user_pt: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        pt_session_plan: {
          select: {
            id: true,
            name: true,
            price: true,
            max_session: true,
            minutes_per_session: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return sessions;
  },

  // Get trainer performance/utilization
  async getTrainerPerformance(filters = {}) {
    const {
      start_date,
      end_date,
      user_pt_id
    } = filters;

    let bookingWhere = {
      is_deleted: false,
      status: 'completed'
    };

    // Filter by start_date
    if (start_date) {
      bookingWhere.booking_time = {
        ...bookingWhere.booking_time,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      bookingWhere.booking_time = {
        ...bookingWhere.booking_time,
        lte: endDateTime
      };
    }

    // Get all completed bookings
    const bookings = await prisma.pTSessionBooking.findMany({
      where: bookingWhere,
      include: {
        personal_trainer_session: {
          include: {
            user_pt: {
              select: {
                id: true,
                name: true,
                email: true,
                qr_code: true
              }
            },
            pt_session_plan: {
              select: {
                id: true,
                name: true,
                price: true,
                minutes_per_session: true
              }
            }
          }
        },
        user_member: {
          select: {
            id: true,
            name: true,
            qr_code: true
          }
        }
      }
    });

    // Group by trainer
    const trainerData = {};

    bookings.forEach(booking => {
      const trainer = booking.personal_trainer_session.user_pt;
      const trainerId = trainer.id;

      if (!trainerData[trainerId]) {
        trainerData[trainerId] = {
          trainer_id: trainer.qr_code,
          trainer_name: trainer.name,
          trainer_email: trainer.email,
          total_sessions: 0,
          total_members: new Set(),
          session_plans: {}
        };
      }

      trainerData[trainerId].total_sessions++;
      trainerData[trainerId].total_members.add(booking.user_member.id);

      // Track session plans
      const planName = booking.personal_trainer_session.pt_session_plan.name;
      if (!trainerData[trainerId].session_plans[planName]) {
        trainerData[trainerId].session_plans[planName] = 0;
      }
      trainerData[trainerId].session_plans[planName]++;
    });

    // Convert to array and format
    let result = Object.values(trainerData).map(data => ({
      trainer_id: data.trainer_id,
      trainer_name: data.trainer_name,
      trainer_email: data.trainer_email,
      total_completed_sessions: data.total_sessions,
      total_unique_members: data.total_members.size,
      session_breakdown: Object.entries(data.session_plans).map(([plan, count]) => ({
        plan_name: plan,
        sessions: count
      }))
    }));

    // Filter by specific trainer if requested
    if (user_pt_id) {
      const targetTrainer = await prisma.user.findUnique({
        where: { id: Number(user_pt_id) },
        select: { qr_code: true }
      });
      if (targetTrainer) {
        result = result.filter(r => r.trainer_id === targetTrainer.qr_code);
      }
    }

    return result.sort((a, b) => b.total_completed_sessions - a.total_completed_sessions);
  },

  // Get PT session revenue
  async getPTSessionRevenue(filters = {}) {
    const {
      start_date,
      end_date,
      pt_session_plan_id
    } = filters;

    let where = {
      is_deleted: false
    };

    if (pt_session_plan_id) {
      where.pt_session_plan_id = Number(pt_session_plan_id);
    }

    // Filter by start_date
    if (start_date) {
      where.created_at = {
        ...where.created_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.created_at = {
        ...where.created_at,
        lte: endDateTime
      };
    }

    const sessions = await prisma.personalTrainerSession.findMany({
      where,
      include: {
        user_member: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        user_pt: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        pt_session_plan: {
          select: {
            id: true,
            name: true,
            price: true,
            max_session: true
          }
        }
      },
      orderBy: {
        created_at: 'desc'
      }
    });

    return sessions;
  },

  // Get PT session summary
  async getPTSessionSummary(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let sessionWhere = {
      is_deleted: false
    };

    let bookingWhere = {
      is_deleted: false
    };

    // Filter by dates for sessions
    if (start_date) {
      sessionWhere.created_at = {
        ...sessionWhere.created_at,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      sessionWhere.created_at = {
        ...sessionWhere.created_at,
        lte: endDateTime
      };
    }

    // Filter by dates for bookings
    if (start_date) {
      bookingWhere.booking_time = {
        ...bookingWhere.booking_time,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      bookingWhere.booking_time = {
        ...bookingWhere.booking_time,
        lte: endDateTime
      };
    }

    // Get session counts by status
    const sessionCounts = await prisma.personalTrainerSession.groupBy({
      by: ['status'],
      where: sessionWhere,
      _count: {
        id: true
      }
    });

    // Get booking counts by status
    const bookingCounts = await prisma.pTSessionBooking.groupBy({
      by: ['status'],
      where: bookingWhere,
      _count: {
        id: true
      }
    });

    // Get revenue (sum of PT session plan prices)
    const sessions = await prisma.personalTrainerSession.findMany({
      where: sessionWhere,
      include: {
        pt_session_plan: {
          select: {
            price: true
          }
        }
      }
    });

    const totalRevenue = sessions.reduce((sum, session) => sum + session.pt_session_plan.price, 0);

    return {
      total_sessions: sessions.length,
      total_revenue: totalRevenue,
      session_status_breakdown: sessionCounts,
      booking_status_breakdown: bookingCounts,
      total_bookings: bookingCounts.reduce((sum, item) => sum + item._count.id, 0)
    };
  }
};
