import prisma from '../../config/database.js';

export const membershipRepository = {
  findAll: async (params = {}) => {
    const { where = {}, orderBy = { created_at: 'desc' }, include = { user: true, membershipPlan: true, membershipCheckinLogs: true }, ...rest } = params;
    return await prisma.membership.findMany({ where, orderBy, include, ...rest });
  },
  findById: async (id) => {
    return await prisma.membership.findUnique({ where: { id: Number(id) }, include: { user: true, membershipPlan: true, membershipCheckinLogs: true } });
  },
  create: async (data) => {
    return await prisma.membership.create({ data });
  },
  update: async (id, data) => {
    return await prisma.membership.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.membership.delete({ where: { id: Number(id) } });
  },
  findActiveByUser: async (user_id) => {
    return await prisma.membership.findMany({
      where: {
        user_id: Number(user_id),
        status: 'active',
        is_active: true
      }
    });
  },  
};
