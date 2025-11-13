import prisma from '../../config/database.js';

export const personalTrainerSessionRepository = {
  findAll: async () => {
    return await prisma.personalTrainerSession.findMany({ orderBy: { created_at: 'desc' } });
  },
  findById: async (id) => {
    return await prisma.personalTrainerSession.findUnique({ where: { id: Number(id) } });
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

  findConflict: async (user_pt_id, start, end) => {
      // Tambahkan jeda 1 detik antar booking
      // booking baru hanya bisa dimulai minimal 1 detik setelah booking_end sebelumnya
      // dan harus selesai minimal 1 detik sebelum booking_start berikutnya
      return await prisma.personalTrainerSession.findFirst({
        where: {
          user_pt_id: Number(user_pt_id),
          status: 'aktif',
          OR: [
            {
              booking_start: { lt: new Date(end.getTime() + 1000) },
              booking_end: { gt: new Date(start.getTime() - 1000) }
            }
          ]
        }
      });
  },

  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const sessions = await prisma.personalTrainerSession.findMany({
      skip,
      take: limit,
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.personalTrainerSession.count();
    return {
      sessions,
      total,
      page,
      limit,
      hasNext: skip + sessions.length < total,
      hasPrev: page > 1
    };
  },
};
