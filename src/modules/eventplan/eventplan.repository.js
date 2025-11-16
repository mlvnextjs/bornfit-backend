import prisma from '../../config/database.js';

export const eventPlanRepository = {
	findAll: async () => {
		return await prisma.eventPlan.findMany({
			where: { is_active: true },
			include: { classes: true },
			orderBy: { created_at: 'desc' }
		});
	},

	findBySearch: async (search) => {
		return await prisma.eventPlan.findMany({
			where: {
				OR: [
					{ name: { contains: search, mode: 'insensitive' } },
					{ access_type: { contains: search, mode: 'insensitive' } }
				],
				is_active: true
			},
			include: { classes: true },
			orderBy: { created_at: 'desc' }
		});
	},

	findById: async (id) => {
		return await prisma.eventPlan.findUnique({
			where: { id: Number(id) },
			include: { classes: true }
		});
	},

	create: async (data) => {
		return await prisma.eventPlan.create({ data });
	},

	update: async (id, data) => {
		return await prisma.eventPlan.update({ where: { id: Number(id) }, data });
	},

	delete: async (id) => {
		return await prisma.eventPlan.delete({ where: { id: Number(id) } });
	},

	findAllPaginated: async ({ page = 1, limit = 10 }) => {
		const skip = (page - 1) * limit;
		const plans = await prisma.eventPlan.findMany({
			skip,
			take: limit,
			include: { classes: true },
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.eventPlan.count();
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
