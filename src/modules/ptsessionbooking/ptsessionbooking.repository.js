import prisma from '../../config/database.js';

export const ptsessionBookingRepository = {
  findAll: async () => {
    return await prisma.pTSessionBooking.findMany({
      where: { deleted_at: null },
      include: {
        user_member: true,
        pt_session_plan: true,
        personal_trainer_session: {
          include: {
            user_pt: true,
            pt_session_plan: true,
          },
        },
      },
      orderBy: { booking_time: 'desc' }
    });
  },

  findBySearch: async (search) => {
    return await prisma.pTSessionBooking.findMany({
      where: {
        is_deleted: false,
        deleted_at: null,
        OR: [
          {
            user_member: {
              name: { contains: search, mode: 'insensitive' }
            }
          },
          {
            pt_session_plan: {
              name: { contains: search, mode: 'insensitive' }
            }
          }
        ]
      },
      include: {
        user_member: true,
        pt_session_plan: true,
        personal_trainer_session: {
          include: {
            user_pt: true,
            pt_session_plan: true,
          },
        },
      },
      orderBy: { booking_time: 'desc' }
    });
  },

  findBySearchPaginated: async (search, { page = 1, limit = 10, status = null, bookingTimeWhere = null, userId = null }) => {
      const skip = (page - 1) * limit;
      const where = {
        is_deleted: false,
        deleted_at: null,
        OR: [
          {
            user_member: {
              name: { contains: search, mode: 'insensitive' }
            }
          },
          {
            pt_session_plan: {
              name: { contains: search, mode: 'insensitive' }
            }
          }
        ]
      };
      // Add booking time filter if provided
      if (bookingTimeWhere) {
        where.booking_time = bookingTimeWhere;
      }
      // Add status filter if provided
      if (status) {
        where.status = status;
      }
      // Add userId filter if provided
      if (userId) {
        where.user_member_id = Number(userId);
      }
      const bookings = await prisma.pTSessionBooking.findMany({
        where,
        skip,
        take: limit,
        include: {
          user_member: true,
          pt_session_plan: true,
          personal_trainer_session: {
            include: {
              user_pt: true,
              pt_session_plan: true,
            },
          },
        },
        orderBy: { booking_time: 'desc' }
      });
      const total = await prisma.pTSessionBooking.count({ where });
      return {
        bookings,
        total,
        page,
        limit,
        hasNext: skip + bookings.length < total,
        hasPrev: page > 1
      };
    },

  findById: async (id) => {
    return await prisma.pTSessionBooking.findFirst({
      where: { id: Number(id), deleted_at: null },
      include: {
        user_member: true,
        pt_session_plan: true,
        personal_trainer_session: {
          include: {
            user_pt: true,
            pt_session_plan: true,
          },
        },
      }
    });
  },

  create: async (data) => {
    return await prisma.pTSessionBooking.create({ data });
  },

  update: async (id, data) => {
    return await prisma.pTSessionBooking.update({
      where: { id: Number(id) },
      data,
    });
  },

  delete: async (id) => {
    return await prisma.pTSessionBooking.delete({
      where: { id: Number(id) },
    });
  },

  softDelete: async (id, deletedBy) => {
    return await prisma.pTSessionBooking.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString(),
      },
    });
  },

  findByPTSessionIDStatus: async (pt_session_id, status) => {
    return await prisma.pTSessionBooking.count({
      where: {
        deleted_at: null,
        personal_trainer_session_id: Number(pt_session_id),
        AND: [
          { status: { in: status } }
        ]
      }
    });
  },

  findAllPaginated: async ({ page = 1, limit = 10, status = null, bookingTimeWhere = null, userId = null }) => {
    const skip = (page - 1) * limit;
    const where = { deleted_at: null };
    // Add booking time filter if provided
    if (bookingTimeWhere) {
      where.booking_time = bookingTimeWhere;
    }
    // Add status filter if provided
    if (status) {
      where.status = status;
    }
    // Add userId filter if provided
    if (userId) {
      where.user_member_id = Number(userId);
    }
    const bookings = await prisma.pTSessionBooking.findMany({
      skip,
      take: limit,
      where,
      include: {
        user_member: true,
        pt_session_plan: true,
        personal_trainer_session: {
          include: {
            user_pt: true,
            pt_session_plan: true,
          },
        },
      },
      orderBy: { booking_time: 'desc' }
    });
    const total = await prisma.pTSessionBooking.count({ where });
    return {
      bookings,
      total,
      page,
      limit,
      hasNext: skip + bookings.length < total,
      hasPrev: page > 1
    };
  },
  
  findByMemberId: async (user_member_id) => {
    return await prisma.pTSessionBooking.findMany({
      where: {
        deleted_at: null,
        personal_trainer_session: {
          user_member_id: parseInt(user_member_id)
        }
      },
      include: {
        personal_trainer_session: {
          include: {
            user_pt: true,
            pt_session_plan: true,
            user_member: true,
          },
        },
      },
      orderBy: { booking_time: 'desc' }
    });
  },
};
