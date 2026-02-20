import prisma from '../../config/database.js';

export const checkinRepository = {
  create: async (data) => {
    return await prisma.checkin.create({ data });
  },

  findUserByQrCode: async (qr_code) => {
    return await prisma.user.findUnique({
      where: { qr_code },
    });
  },

  findUserByQrCodeWithRole: async (qr_code, role = 'member') => {
    return await prisma.user.findUnique({
      where: { qr_code, role, is_deleted: false },
    });
  },

  findMembershipByUserId: async (user_id) => {
    return await prisma.membership.findFirst({
      where: { user_id },
    });
  },

  findAll: async () => {
    return await prisma.checkin.findMany({
      include: { user: true },
      orderBy: { checkin_time: 'desc' },
    });
  },

  findByUserId: async (user_id) => {
    return await prisma.checkin.findMany({
      where: { user_id },
      orderBy: { checkin_time: 'desc' },
      include: { user: {
          include: { memberships: {
              include: { membershipPlan: true }
            }
          }
        } 
      },
    });
  },
  
  findLatestCheckinTimeByUserId: async (user_id) => {
    const list = await prisma.checkin.findMany({
      where: { user_id },
      orderBy: { checkin_time: 'desc' },
      take: 2,
    });

    return list[1] || null;
  },
};
