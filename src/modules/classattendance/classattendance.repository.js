import prisma from '../../config/database.js';

export const classAttendanceRepository = {
	findAll: async () => {
		return await prisma.classAttendance.findMany({
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true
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
				OR: [
					{ status: { contains: search, mode: 'insensitive' } }
				]
			},
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true
					}
				},
				member: true
			},
			orderBy: { created_at: 'desc' }
		});
	},

	findById: async (id) => {
		return await prisma.classAttendance.findUnique({
			where: { id: Number(id) },
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true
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

	findAllPaginated: async ({ page = 1, limit = 10 }) => {
		const skip = (page - 1) * limit;
		const attendances = await prisma.classAttendance.findMany({
			skip,
			take: limit,
			include: {
				class: {
					include: {
						event_plan: true,
						instructor: true
					}
				},
				member: true
			},
			orderBy: { created_at: 'desc' }
		});
		const total = await prisma.classAttendance.count();
		return {
			attendances,
			total,
			page,
			limit,
			hasNext: skip + attendances.length < total,
			hasPrev: page > 1
		};
	}
};
