import prisma from '../../config/database.js';

export const classPurchaseRepository = {
    findBySearchPaginated: async (search, { page = 1, limit = 10 }) => {
      const skip = (page - 1) * limit;
      const where = {
        deleted_at: null,
        OR: [
          { created_by: { contains: search, mode: 'insensitive' } },
          { user: { name: { contains: search, mode: 'insensitive' } } },
          { class: { name: { contains: search, mode: 'insensitive' } } }
        ]
      };
      const purchases = await prisma.classPurchase.findMany({
        where,
        skip,
        take: limit,
        include: {
          user: true,
          class: {
            include: {
              event_plan: true,
              instructor: true,
              trainer: true
            }
          }
        },
        orderBy: { created_at: 'desc' }
      });
      const total = await prisma.classPurchase.count({ where });
      return {
        purchases,
        total,
        page,
        limit,
        hasNext: skip + purchases.length < total,
        hasPrev: page > 1
      };
    },
  findAll: async () => {
    return await prisma.classPurchase.findMany({
      where: {
        deleted_at: null,
      },
      include: {
        user: true,
        class: {
          include: {
            event_plan: true,
            instructor: true,
            trainer: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findById: async (id) => {
    return await prisma.classPurchase.findUnique({
      where: { id: Number(id), deleted_at: null },
      include: {
        user: true,
        class: {
          include: {
            event_plan: true,
            instructor: true,
            trainer: true
          }
        }
      }
    });
  },

  findAllPaginated: async ({ page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const where = { deleted_at: null }
    const purchases = await prisma.classPurchase.findMany({
      skip,
      take: limit,
      where,
      include: {
        user: true,
        class: {
          include: {
            event_plan: true,
            instructor: true,
            trainer: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.classPurchase.count({ where });
    return {
      purchases,
      total,
      page,
      limit,
      hasNext: skip + purchases.length < total,
      hasPrev: page > 1
    };
  },

  findByUserAndClass: async (user_id, class_id) => {
    const where = {
      deleted_at: null,
      user_id: Number(user_id),
      class_id: Number(class_id)
    };
    return await prisma.classPurchase.findMany({
      where,
      include: {
        user: true,
        class: {
          include: {
            event_plan: true,
            instructor: true,
            trainer: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });
  },

  findByUserPaginated: async (user_id, { page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const where = {
      deleted_at: null,
      user_id: Number(user_id),
    };
    const purchases = await prisma.classPurchase.findMany({
      where,
      skip,
      take: limit,
      include: {
        user: true,
        class: {
          include: {
            event_plan: true,
            instructor: true,
            trainer: true
          }
        }
      },
      orderBy: { created_at: 'desc' }
    });
    const total = await prisma.classPurchase.count({ where });
    return {
      purchases,
      total,
      page,
      limit,
      hasNext: skip + purchases.length < total,
      hasPrev: page > 1
    };
  },

  create: async (data) => {
    return await prisma.classPurchase.create({ data });
  },

  update: async (id, data) => {
    return await prisma.classPurchase.update({ where: { id: Number(id) }, data });
  },

  delete: async (id) => {
    return await prisma.classPurchase.delete({ where: { id: Number(id) } });
  },

  softDelete: async (id, deletedBy) => {
		return await prisma.classPurchase.update({
		where: { id: Number(id) },
		data: {
			deleted_at: new Date(),
			deleted_by: deletedBy.toString()
		}
		});
	},
};
