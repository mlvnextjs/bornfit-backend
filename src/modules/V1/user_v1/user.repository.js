  import prisma from '../../../config/database.js';

export const userRepository = {
  findAll: async () => {
    return await prisma.user.findMany({
      where: { is_deleted: false },
      orderBy: { created_at: 'desc' }
    });
  },

  findBySearch: async (search) => {
    return await prisma.user.findMany({
      where: {
        is_deleted: false,
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } }
        ]
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findById: async (id) => {
    return await prisma.user.findUnique({ where: { id: Number(id) } });
  },

  findByEmail: async (email) => {
    return await prisma.user.findFirst({ 
      where: { 
        email,
        is_deleted: false 
      } 
    });
  },

  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const users = await prisma.user.findMany({
      skip,
      take: limit,
      where: { is_deleted: false },
      orderBy: { created_at: 'desc' }
    });
    // const total = await prisma.user.count();
    const total = await prisma.user.count({ where: { is_deleted: false } });
    return {
      users,
      total,
      page,
      limit,
      hasNext: skip + users.length < total,
      hasPrev: page > 1
    };
  },

  create: async (data) => {
    return await prisma.user.create({ data });
  },

  update: async (id, data) => {
    return await prisma.user.update({
      where: { id: Number(id) },
      data,
    });
  },

  delete: async (id) => {
    return await prisma.user.update({
      where: { id: Number(id) },
      data: { is_deleted: true },
    });
  },

  findByRole: async (role) => {
    return await prisma.user.findMany({
      where: {
        is_deleted: false,
        role,
      },
      orderBy: { created_at: 'desc' }
    });
  },
};
