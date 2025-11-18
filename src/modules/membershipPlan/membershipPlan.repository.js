import prisma from '../../config/database.js';

export const membershipPlanRepository = {
  findAll: async () => {
    return await prisma.membershipPlan.findMany({ orderBy: { created_at: 'desc' }, include: { schedules: true } });
  },
  findById: async (id) => {
    return await prisma.membershipPlan.findUnique({ where: { id: Number(id) }, include: { schedules: true } });
  },
  create: async (data) => {
    return await prisma.membershipPlan.create({ data });
  },
  update: async (id, data) => {
    return await prisma.membershipPlan.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.membershipPlan.delete({ where: { id: Number(id) } });
  }
};
