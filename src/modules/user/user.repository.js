import prisma from '../../config/database.js';

export const userRepository = {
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
    return await prisma.user.findMany({ orderBy: { created_at: 'desc' } });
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
