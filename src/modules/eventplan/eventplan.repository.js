import prisma from '../../config/database.js';

export const eventPlanRepository = {
	findAll: async () => {
		return await prisma.eventPlan.findMany({
			where: { is_active: true, deleted_at: null },
			include: { classes: true },
			orderBy: { created_at: 'desc' }
		});
	},

	findBySearch: async (search) => {
		return await prisma.eventPlan.findMany({
			where: {
				deleted_at: null,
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
			where: { id: Number(id), deleted_at: null },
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

	findAllPaginated: async ({ page = 1, limit = 10, search, is_active }) => {
		const skip = (page - 1) * limit;
		let where = {deleted_at: null};
		if (typeof is_active !== 'undefined') {
			where.is_active = is_active === true || is_active === 'true';
		}
		if (search) {
			where.OR = [
				{ name: { contains: search, mode: 'insensitive' } },
				{ access_type: { contains: search, mode: 'insensitive' } }
			];
		}
		const plans = await prisma.eventPlan.findMany({
			skip,
			take: limit,
			where,
			include: { classes: true },
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.eventPlan.count({ where });
		return {
			plans,
			total,
			page,
			limit,
			hasNext: skip + plans.length < total,
			hasPrev: page > 1
		};
	},

	softDelete: async (id, deletedBy) => {
		return await prisma.eventPlan.update({
		where: { id: Number(id) },
		data: {
			deleted_at: new Date(),
			deleted_by: deletedBy.toString()
		}
		});
	},
};
