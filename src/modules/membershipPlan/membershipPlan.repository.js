import prisma from '../../config/database.js';

export const membershipPlanRepository = {
  findAll: async () => {
    return await prisma.membershipPlan.findMany({ 
      orderBy: { created_at: 'desc' }, 
      include: { schedules: true }, 
      where: { 
        is_deleted: false,
        deleted_at: null 
      } 
    });
  },
  findById: async (id) => {
    return await prisma.membershipPlan.findFirst({ 
      where: { 
        id: Number(id), 
        is_deleted: false,
        deleted_at: null 
      }, 
      include: { schedules: true } 
    });
  },
  create: async (data) => {
    return await prisma.membershipPlan.create({ data });
  },
  update: async (id, data) => {
    return await prisma.membershipPlan.update({ where: { id: Number(id) }, data });
  },
  delete: async (id) => {
    return await prisma.membershipPlan.delete({ where: { id: Number(id) } });
  },
  softDelete: async (id, deletedBy) => {
    return await prisma.membershipPlan.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString()
      }
    });
  }
};
