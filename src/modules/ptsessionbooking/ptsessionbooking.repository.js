import prisma from '../../config/database.js';

export const ptsessionBookingRepository = {
  findAll: async () => {
    return await prisma.pTSessionBooking.findMany({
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

  findBySearchPaginated: async (search, { page = 1, limit = 10 }) => {
      const skip = (page - 1) * limit;
      const where = {
        is_deleted: false,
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
    return await prisma.pTSessionBooking.findUnique({
      where: { id: Number(id) },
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

  findByPTSessionIDStatus: async (pt_session_id, status) => {
    return await prisma.pTSessionBooking.count({
      where: {
        personal_trainer_session_id: Number(pt_session_id),
        AND: [
          { status: { in: status } }
        ]
      }
    });
  },

  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const bookings = await prisma.pTSessionBooking.findMany({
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
    const total = await prisma.pTSessionBooking.count();
    return {
      bookings,
      total,
      page,
      limit,
      hasNext: skip + bookings.length < total,
      hasPrev: page > 1
    };
  },
};
