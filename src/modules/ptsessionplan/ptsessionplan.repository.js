import prisma from '../../config/database.js';

export const ptSessionPlanRepository = {
  findAll: async () => {
    return await prisma.pTSessionPlan.findMany({ where: { is_deleted: false, deleted_at: null }, orderBy: { created_at: 'desc' } });
  },

  findBySearch: async (search) => {
    return await prisma.pTSessionPlan.findMany({
      where: {
        is_deleted: false,
        deleted_at: null,
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { duration: { equals: Number(search) } },
          { price: { equals: Number(search) } }
        ]
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findBySearchPaginated: async (search, { page = 1, limit = 10, includeDeleted = false }) => {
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
      ...(includeDeleted ? {} : { is_deleted: false, deleted_at: null }),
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
    return await prisma.pTSessionPlan.findFirst({ where: { id: Number(id), deleted_at: null } });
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

  softDelete: async (id, deletedBy) => {
    return await prisma.pTSessionPlan.update({
      where: { id: Number(id) },
      data: {
        deleted_at: new Date(),
        deleted_by: deletedBy.toString(),
      },
    });
  },

  findAllPaginated: async ({ page = 1, limit = 10, includeDeleted = false }) => {
    const skip = (page - 1) * limit;
    const where = includeDeleted ? {} : { is_deleted: false, deleted_at: null };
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
  }
};
