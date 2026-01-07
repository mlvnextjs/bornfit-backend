import prisma from '../../config/database.js';

export const membershipTransferRepository = {
  findAll: async (params = {}) => {
    const { 
      where = {}, 
      orderBy = { created_at: 'desc' }, 
      include = { 
        fromMembership: { include: { user: true, membershipPlan: true } },
        toMembership: { include: { user: true, membershipPlan: true } },
        fromUser: true,
        toUser: true
      }, 
      ...rest 
    } = params;
    const whereWithSoftDelete = {
      ...where,
      deleted_at: null
    };
    return await prisma.membershipTransfer.findMany({ where: whereWithSoftDelete, orderBy, include, ...rest });
  },
  
  findById: async (id) => {
    return await prisma.membershipTransfer.findFirst({ 
      where: { 
        id: Number(id),
        deleted_at: null
      }, 
      include: { 
        fromMembership: { 
          include: { 
            user: true, 
            membershipPlan: true 
          } 
        },
        toMembership: { 
          include: { 
            user: true, 
            membershipPlan: true 
          } 
        },
        fromUser: true,
        toUser: true
      } 
    });
  },
  
  create: async (data) => {
    return await prisma.membershipTransfer.create({ data });
  },
  
  update: async (id, data) => {
    return await prisma.membershipTransfer.update({ 
      where: { id: Number(id) }, 
      data 
    });
  },
  
  delete: async (id) => {
    return await prisma.membershipTransfer.delete({ 
      where: { id: Number(id) } 
    });
  },
  
  softDelete: async (id, deletedBy) => {
    return await prisma.membershipTransfer.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString()
      }
    });
  },
};
