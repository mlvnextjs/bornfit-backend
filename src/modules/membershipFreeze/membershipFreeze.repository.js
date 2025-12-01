import prisma from '../../config/database.js';

export const membershipFreezeRepository = {
  findAll: async (params = {}) => {
    const { where = {}, orderBy = { created_at: 'desc' }, include = { membership: { include: { user: true, membershipPlan: true } } }, ...rest } = params;
    return await prisma.membershipFreeze.findMany({ where, orderBy, include, ...rest });
  },
  
  findById: async (id) => {
    return await prisma.membershipFreeze.findUnique({ 
      where: { id: Number(id) }, 
      include: { 
        membership: { 
          include: { 
            user: true, 
            membershipPlan: true 
          } 
        } 
      } 
    });
  },
  
  findByMembershipId: async (membershipId) => {
    return await prisma.membershipFreeze.findMany({
      where: { 
        membership_id: Number(membershipId),
        status: 'active'
      },
      include: {
        membership: {
          include: {
            user: true,
            membershipPlan: true
          }
        }
      }
    });
  },
  
  create: async (data) => {
    return await prisma.membershipFreeze.create({ data });
  },
  
  update: async (id, data) => {
    return await prisma.membershipFreeze.update({ 
      where: { id: Number(id) }, 
      data 
    });
  },
  
  delete: async (id) => {
    return await prisma.membershipFreeze.delete({ 
      where: { id: Number(id) } 
    });
  },
};
