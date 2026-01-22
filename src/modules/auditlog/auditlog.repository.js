import prisma from '../../config/database.js';

export const auditLogRepository = {
  create: async (data) => {
    return await prisma.auditLog.create({ data });
  },

  update: async (id, data) => {
    return await prisma.auditLog.update({ where: { id: Number(id) }, data, });
  },

  findAll: async (filters = {}) => {
    const { page = 1, limit = 50, action, entity, user_id, startDate, endDate, user_name, exclude_action, status } = filters;
    const where = {};
    
    if (action) {
      where.action = action;
    } else if (exclude_action) {
      where.action = {
        not: exclude_action
      };
    }

    if (status) {
      where.status = status;
    }
    
    if (entity) {
      where.entity = {
        contains: entity,
        mode: 'insensitive'
      };
    }
    
    if (user_id) where.user_id = parseInt(user_id);
    if (user_name) {
      where.user_name = {
        contains: user_name,
        mode: 'insensitive'
      }
    };
    if (startDate || endDate) {
      where.timestamp = {};
      
      if (startDate) {
        where.timestamp.gte = new Date(startDate); // 2026-01-04T00:00:00
      }

      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); // 2026-01-05T23:59:59.999
        where.timestamp.lte = end;
      }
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
