import prisma from '../../config/database.js';

export const membershipCheckinLogRepository = {
  findAll: async () => {
    return await prisma.membershipCheckinLog.findMany({ orderBy: { created_at: 'desc' }, include: { user: true, membership: true } });
  },
  findById: async (id) => {
    return await prisma.membershipCheckinLog.findUnique({ where: { id: Number(id) }, include: { user: true, membership: true } });
  },
  create: async (data) => {
    return await prisma.membershipCheckinLog.create({ data });
  },
  update: async (id, data) => {
    return await prisma.membershipCheckinLog.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.membershipCheckinLog.delete({ where: { id: Number(id) } });
  }
};
