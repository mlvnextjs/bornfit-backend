import prisma from '../../config/database.js';

export const ptSessionPlanRepository = {
  findAll: async () => {
    return await prisma.pTSessionPlan.findMany({ orderBy: { created_at: 'desc' } });
  },
  findById: async (id) => {
    return await prisma.pTSessionPlan.findUnique({ where: { id: Number(id) } });
  },
  create: async (data) => {
    return await prisma.pTSessionPlan.create({ data });
  },
  update: async (id, data) => {
    return await prisma.pTSessionPlan.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.pTSessionPlan.delete({ where: { id: Number(id) } });
  },
};
