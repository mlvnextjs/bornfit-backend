import prisma from '../../config/database.js';

export const auditLogRepository = {
  create: async (data) => {
    return await prisma.auditLog.create({ data });
  },

  findAll: async (filters = {}) => {
    const { page = 1, limit = 50, action, entity, user_id, startDate, endDate } = filters;
    
    const where = {};
    
    if (action) where.action = action;
    if (entity) where.entity = entity;
    if (user_id) where.user_id = parseInt(user_id);
    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) where.timestamp.gte = new Date(startDate);
      if (endDate) where.timestamp.lte = new Date(endDate);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page: parseInt(page), limit: parseInt(limit) };
  },

  findById: async (id) => {
    return await prisma.auditLog.findUnique({
      where: { id: Number(id) },
    });
  },

  delete: async (id) => {
    return await prisma.auditLog.delete({
      where: { id: Number(id) },
    });
  },

  deleteOlderThan: async (days) => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return await prisma.auditLog.deleteMany({
      where: {
        timestamp: {
          lt: cutoffDate,
        },
      },
    });
  },
};
