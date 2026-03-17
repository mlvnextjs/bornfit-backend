import prisma from '../../config/database.js';

export const membershipRepository = {
  findAll: async (params = {}) => {
    const { where = { deleted_at: null }, orderBy = { created_at: 'desc' }, include = { user: true, membershipPlan: true, membershipCheckinLogs: true }, ...rest } = params;
  
    return await prisma.membership.findMany({ where: where, orderBy, include, ...rest });
  },
  findById: async (id) => {
    return await prisma.membership.findFirst({ 
      where: { 
        id: Number(id),
        deleted_at: null
      }, 
      include: { user: true, membershipPlan: true, membershipCheckinLogs: true } 
    });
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
  softDelete: async (id, deletedBy) => {
    return await prisma.membership.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString()
      }
    });
  },
  findActiveByUser: async (user_id) => {
    return await prisma.membership.findMany({
      where: {
        user_id: Number(user_id),
        status: 'active',
        is_active: true,
        deleted_at: null
      }
    });
  },  
  findByUserMembershipId: async (user_id, membership_id) => {
    return await prisma.membership.findUnique({
      where: { user_id, id: membership_id },
    });
  },

  findFirstActiveByUserId: async (user_id) => {
    return await prisma.membership.findFirst({ 
      where: { 
        user_id: Number(user_id), 
        is_active: true 
      } 
    });
  },

  findFreezeByUserId: async (user_id) => {
    return await prisma.membership.findFirst({ 
      where: { 
        user_id: Number(user_id), 
        status: 'frozen',
      } 
    });
  },

  findPendingByUserId: async (user_id) => {
    return await prisma.membership.findFirst({
      where: { 
        user_id: Number(user_id), 
        is_active: false,
        status: 'pending'
      }
    });
  },

  findRecentExpiredByUserId: async (user_id) => {
    return await prisma.membership.findFirst({
      where: { 
        user_id: Number(user_id),
        is_active: false,
        status: 'expired',
      },
      orderBy: {
        end_date: 'desc'
      }
    });
  },
};
