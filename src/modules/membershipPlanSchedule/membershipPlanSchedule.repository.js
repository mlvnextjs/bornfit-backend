import prisma from '../../config/database.js';

export const membershipPlanScheduleRepository = {
  findAll: async () => {
    return await prisma.membershipPlanSchedule.findMany({ orderBy: { created_at: 'desc' }, include: { membershipPlan: true } });
  },
  findById: async (id) => {
    return await prisma.membershipPlanSchedule.findUnique({ where: { id: Number(id) }, include: { membershipPlan: true } });
  },
  create: async (data) => {
    return await prisma.membershipPlanSchedule.create({ data });
  },
  update: async (id, data) => {
    return await prisma.membershipPlanSchedule.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.membershipPlanSchedule.delete({ where: { id: Number(id) } });
  }
};
