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
    return await prisma.membershipTransfer.findMany({ where, orderBy, include, ...rest });
  },
  
  findById: async (id) => {
    return await prisma.membershipTransfer.findUnique({ 
      where: { id: Number(id) }, 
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
};
