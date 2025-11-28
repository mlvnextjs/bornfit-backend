import prisma from '../../config/database.js';

export const classRepository = {
		findBySearchPaginated: async (search, { page = 1, limit = 10 }) => {
			const skip = (page - 1) * limit;
			const where = {
				OR: [
					{ notes: { contains: search, mode: 'insensitive' } },
					{ class_type: { contains: search, mode: 'insensitive' } }
				]
			};
			const classes = await prisma.class.findMany({
				where,
				skip,
				take: limit,
				include: {
					event_plan: true,
					instructor: true,
					attendances: true
				},
				orderBy: { created_at: 'desc' }
			});
			const total = await prisma.class.count({ where });
			return {
				classes,
				total,
				page,
				limit,
				hasNext: skip + classes.length < total,
				hasPrev: page > 1
			};
		},
	findAll: async () => {
		return await prisma.class.findMany({
			include: {
				event_plan: true,
				instructor: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findBySearch: async (search) => {
		return await prisma.class.findMany({
			where: {
				OR: [
					{ notes: { contains: search, mode: 'insensitive' } },
					{ class_type: { contains: search, mode: 'insensitive' } }
				]
			},
			include: {
				event_plan: true,
				instructor: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findById: async (id) => {
		return await prisma.class.findUnique({
			where: { id: Number(id) },
			include: {
				event_plan: true,
				instructor: true,
				attendances: true
			}
		});
	},

	create: async (data) => {
		return await prisma.class.create({ data });
	},

	update: async (id, data) => {
		return await prisma.class.update({ where: { id: Number(id) }, data });
	},

	delete: async (id) => {
		return await prisma.class.delete({ where: { id: Number(id) } });
	},

	findAllPaginated: async ({ page = 1, limit = 10 }) => {
		const skip = (page - 1) * limit;
		const classes = await prisma.class.findMany({
			skip,
			take: limit,
			include: {
				event_plan: true,
				instructor: true,
				attendances: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.class.count();
		return {
			classes,
			total,
			page,
			limit,
			hasNext: skip + classes.length < total,
			hasPrev: page > 1
		};
	}
};
