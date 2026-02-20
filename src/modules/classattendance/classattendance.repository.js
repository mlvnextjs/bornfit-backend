import prisma from '../../config/database.js';

export const classAttendanceRepository = {
	findAll: async () => {
		return await prisma.classAttendance.findMany({
			where: {
				deleted_at: null,
			},
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true,
						trainer: true
					}
				},
				member: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findBySearch: async (search) => {
		return await prisma.classAttendance.findMany({
			where: {
				deleted_at: null,
				OR: [
					{ status: { contains: search, mode: 'insensitive' } }
				]
			},
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true,
						trainer: true
					}
				},
				member: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findById: async (id) => {
		return await prisma.classAttendance.findUnique({
			where: { id: Number(id), deleted_at: null },
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true,
						trainer: true
					}
				},
				member: true
			}
		});
	},

	create: async (data) => {
		return await prisma.classAttendance.create({ data });
	},

	update: async (id, data) => {
		return await prisma.classAttendance.update({ where: { id: Number(id) }, data });
	},

	delete: async (id) => {
		return await prisma.classAttendance.delete({ where: { id: Number(id) } });
	},

	findAllPaginated: async ({ page = 1, limit = 10, userId = null }) => {
		const skip = (page - 1) * limit;
		const where = { deleted_at: null }
		if (userId) {
			where.member_id = Number(userId);
		}
		const attendances = await prisma.classAttendance.findMany({
			skip,
			take: limit,
			where,
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true,
						trainer: true
					}
				},
				member: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.classAttendance.count({ where });
		return {
			attendances,
			total,
			page,
			limit,
			hasNext: skip + attendances.length < total,
			hasPrev: page > 1
		};
	},

	findBySearchPaginated: async (search, { page = 1, limit = 10, userId = null }) => {
      const skip = (page - 1) * limit;
      const where = {
		deleted_at: null,
        OR: [
          { status: { contains: search, mode: 'insensitive' } },
          { member: { name: { contains: search, mode: 'insensitive' } } },
          { class: { name: { contains: search, mode: 'insensitive' } } },
          { class: { event_plan: { name: { contains: search, mode: 'insensitive' } } } },
          { class: { instructor: { name: { contains: search, mode: 'insensitive' } } } },
          { class: { trainer: { name: { contains: search, mode: 'insensitive' } } } },
        ]
      };
	  if (userId) {
		  where.member_id = Number(userId);
	  }
      const attendances = await prisma.classAttendance.findMany({
        where,
        skip,
        take: limit,
        include: {
			class: {
				include: {
					event_plan: true,
					instructor: true,
					trainer: true
				}
			},
			member: true
		},
        orderBy: { created_at: 'desc' }
      });
      const total = await prisma.classAttendance.count({ where });
      return {
        attendances,
        total,
        page,
        limit,
        hasNext: skip + attendances.length < total,
        hasPrev: page > 1
      };
    },

	softDelete: async (id, deletedBy) => {
		return await prisma.classAttendance.update({
		where: { id: Number(id) },
		data: {
			deleted_at: new Date(),
			deleted_by: deletedBy.toString()
		}
		});
	},

	findByStatusAndDateRange: async (status, startDate, endDate) => {
		return await prisma.classAttendance.findMany({
			where: {
				status,
				class: {
					class_date: { gte: startDate, lt: endDate }
				}
			},
			include: { 
				member: true, 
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

	findByMemberId: async (memberId, include = {}) => {
		return await prisma.classAttendance.findMany({
			where: { member_id: memberId },
			include: include
		});
	},

	findUniqueById: async (id) => {
		return await prisma.classAttendance.findUnique({ 
			where: { id: Number(id) } 
		});
	},

	countByMemberAndDateRange: async (memberId, startDate, status = null) => {
		const where = {
			member_id: memberId,
			checked_in_at: { gte: startDate }
		};
		if (status) {
			where.status = status;
		}
		return await prisma.classAttendance.count({ where });
	},
};
