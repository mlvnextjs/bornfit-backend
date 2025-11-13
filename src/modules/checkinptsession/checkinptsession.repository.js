import prisma from '../../config/database.js';

export const checkinPTSessionRepository = {
  create: async (data) => {
    return await prisma.checkinPTSession.create({ data });
  },
  findAll: async () => {
    return await prisma.checkinPTSession.findMany({ orderBy: { checkin_time: 'desc' } });
  },
};
