import prisma from '../../config/database.js';

export const userRepository = {
    findBySearch: async (search) => {
      return await prisma.user.findMany({
        where: {
          is_deleted: false,
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } }
          ]
        },
        orderBy: { created_at: 'desc' }
      });
    },
  findByFilter: async (filter = {}) => {
    const where = {
      is_deleted: false,
    };
    
    if (filter.role) {
      where.role = filter.role;
    }

    if (filter.exclude_role) {
      const list = Array.isArray(filter.exclude_role)
        ? filter.exclude_role
        : [filter.exclude_role];

      where.NOT = {
        role: { in: list }
      };
    }

    return await prisma.user.findMany({ where, orderBy: { created_at: 'desc' } });
  },
  findByQrCode: async (qr_code) => {
      return await prisma.user.findFirst({ where: { qr_code } });
    },
  findByEmail: async (email) => {
    return await prisma.user.findFirst({ where: { email } });
  },
  findByPhone: async (phone) => {
    return await prisma.user.findFirst({ where: { phone } });
  },
  findAll: async () => {
    return await prisma.user.findMany({ where: {is_deleted: false}, orderBy: { created_at: 'desc' } });
  },
  findById: async (id) => {
    return await prisma.user.findUnique({ where: { id } });
  },
  create: async (data) => {
    return await prisma.user.create({ data });
  },
  update: async (id, data) => {
    return await prisma.user.update({ where: { id }, data });
  },
  delete: async (id) => {
    return await prisma.user.delete({ where: { id } });
  }
};
