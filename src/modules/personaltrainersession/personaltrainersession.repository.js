import prisma from '../../config/database.js';

export const personalTrainerSessionRepository = {
    findByMemberIdSearchPaginated: async (user_member_id, search, { page = 1, limit = 10 }) => {
      const skip = (page - 1) * limit;
      const where = {
        user_member_id: Number(user_member_id),
        status: 'active',
        is_deleted: false,
        deleted_at: null,
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { user_pt: { name: { contains: search, mode: 'insensitive' } } },
          { pt_session_plan: { name: { contains: search, mode: 'insensitive' } } }
        ]
      };
      const sessions = await prisma.personalTrainerSession.findMany({
        where,
        skip,
        take: limit,
        include: {
          pt_session_plan: true,
          user_member: true,
          user_pt: true,
        },
        orderBy: { created_at: 'desc' }
      });
      const total = await prisma.personalTrainerSession.count({ where });
      return {
        sessions,
        total,
        page,
        limit,
        hasNext: skip + sessions.length < total,
        hasPrev: page > 1
      };
    },
  findAll: async () => {
    return await prisma.personalTrainerSession.findMany({
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      where: { is_deleted: false, deleted_at: null },
      orderBy: { created_at: 'desc' }
    });
  },

  findBySearch: async (search) => {
    return await prisma.personalTrainerSession.findMany({
      where: {
        is_deleted: false,
        deleted_at: null,
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { user_member: { name: { contains: search, mode: 'insensitive' } } },
          { pt_session_plan: { name: { contains: search, mode: 'insensitive' } } }
        ]
      },
      include: {
        user_member: true,
        pt_session_plan: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findBySearchPaginated: async (search, { page = 1, limit = 10, status = null, userId = null }) => {
    const skip = (page - 1) * limit;
    const where = {
      is_deleted: false,
      deleted_at: null,
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { user_member: { name: { contains: search, mode: 'insensitive' } } },
        { pt_session_plan: { name: { contains: search, mode: 'insensitive' } } }
      ]
    };
    if (status) {
      where.status = status;
    }
    if (userId) {
      where.user_member_id = Number(userId);
    }
    const sessions = await prisma.personalTrainerSession.findMany({
      where,
      skip,
      take: limit,
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.personalTrainerSession.count({ where });
    return {
      sessions,
      total,
      page,
      limit,
      hasNext: skip + sessions.length < total,
      hasPrev: page > 1
    };
  },

  findById: async (id) => {
    return await prisma.personalTrainerSession.findFirst({
      where: { id: Number(id), deleted_at: null },
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
    });
  },

  create: async (data) => {
    return await prisma.personalTrainerSession.create({ data });
  },

  update: async (id, data) => {
    return await prisma.personalTrainerSession.update({ where: { id: Number(id) }, data });
  },

  delete: async (id) => {
    return await prisma.personalTrainerSession.delete({ where: { id: Number(id) } });
  },

  softDelete: async (id, deletedBy) => {
    return await prisma.personalTrainerSession.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString(),
      },
    });
  },

  findConflict: async (user_pt_id, start, end) => {
      // Tambahkan jeda 1 detik antar booking
      // booking baru hanya bisa dimulai minimal 1 detik setelah booking_end sebelumnya
      // dan harus selesai minimal 1 detik sebelum booking_start berikutnya
      return await prisma.personalTrainerSession.findFirst({
        where: {
          user_pt_id: Number(user_pt_id),
          status: 'active',
          OR: [
            {
              booking_start: { lt: new Date(end.getTime() + 1000) },
              booking_end: { gt: new Date(start.getTime() - 1000) }
            }
          ]
        }
      });
  },

  findAllPaginated: async ({page = 1, limit = 10, status = null, userId = null }) => {
    const skip = (page - 1) * limit;
    const where = { deleted_at: null }
    if (status) {
      where.status = status;
    }
    if (userId) {
      where.user_member_id = Number(userId);
    }
    const sessions = await prisma.personalTrainerSession.findMany({
      skip,
      take: limit,
      where,
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.personalTrainerSession.count({ where });
    return {
      sessions,
      total,
      page,
      limit,
      hasNext: skip + sessions.length < total,
      hasPrev: page > 1
    };
  },

  findByMemberId: async (user_member_id, { page = 1, limit = 10 } = {}) => {
    const skip = (page - 1) * limit;
    const where = { user_member_id: Number(user_member_id), is_deleted: false, deleted_at: null, status: 'active' };
    const sessions = await prisma.personalTrainerSession.findMany({
      where,
      skip,
      take: limit,
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.personalTrainerSession.count({ where });
    return {
      sessions,
      total,
      page,
      limit,
      hasNext: skip + sessions.length < total,
      hasPrev: page > 1
    };
  },

  findByTrainerId: async (user_pt_id, { page = 1, limit = 10, status = null } = {}) => {
    const skip = (page - 1) * limit;
    const where = { user_pt_id: Number(user_pt_id), is_deleted: false, deleted_at: null };
    if (status) {
      where.status = status;
    }
    const sessions = await prisma.personalTrainerSession.findMany({
      where,
      skip,
      take: limit,
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.personalTrainerSession.count({ where });
    return {
      sessions,
      total,
      page,
      limit,
      hasNext: skip + sessions.length < total,
      hasPrev: page > 1
    };
  },

  findActiveByMemberId: async (user_member_id) => {
    return await prisma.personalTrainerSession.findMany({
      where: { 
        user_member_id: Number(user_member_id), 
        is_deleted: false, 
        status: 'active' 
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findLatestActiveByMemberId: async (user_member_id) => {
    return await prisma.personalTrainerSession.findFirst({
      where: { 
        user_member_id: Number(user_member_id), 
        is_deleted: false,
        deleted_at: null,
        status: 'active'
      },
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
  },
  
  findLatestByMemberId: async (user_member_id) => {
    return await prisma.personalTrainerSession.findFirst({
      where: { 
        user_member_id: Number(user_member_id), 
        is_deleted: false,
        deleted_at: null,
      },
      include: {
        pt_session_plan: true,
        user_member: true,
        user_pt: true,
      },
      orderBy: { created_at: 'desc' }
    });
  },
};
