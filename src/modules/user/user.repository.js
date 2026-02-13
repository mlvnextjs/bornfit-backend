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
    // Jika filter sudah berisi where clause langsung, gunakan itu
    // Jika tidak, build where clause dari filter
    let where;
    if (filter.OR || filter.NOT || filter.is_deleted !== undefined) {
      // Filter sudah berupa where clause yang siap pakai
      where = filter;
    } else {
      // Build where clause dari filter object
      where = {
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
    }
    return await prisma.user.findMany({ where, orderBy: { created_at: 'desc' } });
  },
  findByQrCode: async (qr_code) => {
      return await prisma.user.findFirst({ where: { qr_code } });
    },
  findByEmail: async (email) => {
    return await prisma.user.findFirst({ where: { email, is_deleted: false } });
  },
  findByPhone: async (phone) => {
    return await prisma.user.findFirst({ where: { phone, is_deleted: false } });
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
  },
  findBirthdaysThisMonth: async ({ page = 1, limit = 10 } = {}) => {
    const month = new Date().getMonth() + 1;

    // ambil semua data dulu
    const allUsers = await prisma.$queryRaw`
      SELECT 
        u.id, 
        u.name, 
        u.email, 
        u.date_of_birth, 
        u.phone
      FROM "user" u
      WHERE u.is_deleted = false
        AND EXTRACT(MONTH FROM u.date_of_birth) = EXTRACT(MONTH FROM CURRENT_DATE)
        AND EXISTS (
          SELECT 1 
          FROM membership m 
          WHERE m.user_id = u.id
        )
      ORDER BY EXTRACT(DAY FROM u.date_of_birth) ASC;
    `;

    const total = allUsers.length;

    // pagination manual
    const start = (page - 1) * limit;
    const end = start + limit;
    const users = allUsers.slice(start, end);

    return { users, total, page, limit };
  }
};
