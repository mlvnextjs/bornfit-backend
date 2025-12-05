import prisma from '../../config/database.js';

export const ptSessionPlanRepository = {
  findAll: async () => {
    return await prisma.pTSessionPlan.findMany({ where: { is_deleted: false }, orderBy: { created_at: 'desc' } });
  },

  findBySearch: async (search) => {
    return await prisma.pTSessionPlan.findMany({
      where: {
        is_deleted: false,
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { duration: { equals: Number(search) } },
          { price: { equals: Number(search) } }
        ]
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findBySearchPaginated: async (search, { page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    // 1. Cek apakah input adalah angka valid
    const searchAsNumber = Number(search);
    const isNumber = !isNaN(searchAsNumber);

    // 2. Mulai buat kondisi OR dasar (pencarian teks)
    const orConditions = [
        { name: { contains: search, mode: 'insensitive' } }
    ];

    // 3. Jika input adalah angka, baru tambahkan pencarian ke kolom angka
    if (isNumber) {
        orConditions.push({ duration: { equals: searchAsNumber } });
        orConditions.push({ price: { equals: searchAsNumber } });
    }

    // 4. Masukkan ke dalam where clause
    const where = {
        is_deleted: false,
        OR: orConditions
    };
    const plans = await prisma.pTSessionPlan.findMany({
      where,
      skip,
      take: limit,
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.pTSessionPlan.count({ where });
    return {
      plans,
      total,
      page,
      limit,
      hasNext: skip + plans.length < total,
      hasPrev: page > 1
    };
  },
  
  findById: async (id) => {
    return await prisma.pTSessionPlan.findUnique({ where: { id: Number(id) } });
  },

  create: async (data) => {
    return await prisma.pTSessionPlan.create({ data });
  },

  update: async (id, data) => {
    return await prisma.pTSessionPlan.update({ where: { id: Number(id) }, data });
  },

  delete: async (id) => {
    return await prisma.pTSessionPlan.delete({ where: { id: Number(id) } });
  },

  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const plans = await prisma.pTSessionPlan.findMany({
      skip,
      take: limit,
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.pTSessionPlan.count();
    return {
      plans,
      total,
      page,
      limit,
      hasNext: skip + plans.length < total,
      hasPrev: page > 1
    };
  }
};
