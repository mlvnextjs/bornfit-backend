import prisma from '../../config/database.js';

export const ratingRepository = {
	findAll: async () => {
		return await prisma.rating.findMany({
			include: { class: true, instructor: true, member: true },
			orderBy: { created_at: 'desc' }
		});
	},
	findByClass: async (class_id) => {
		return await prisma.rating.findMany({
			where: { class_id: Number(class_id) },
			include: { member: true },
			orderBy: { created_at: 'desc' }
		});
	},
	findByInstructor: async (instructor_id) => {
		return await prisma.rating.findMany({
			where: { instructor_id: Number(instructor_id) },
			include: { member: true },
			orderBy: { created_at: 'desc' }
		});
	},
	findByMember: async (member_id) => {
		return await prisma.rating.findMany({
			where: { member_id: Number(member_id) },
			include: { class: true, instructor: true },
			orderBy: { created_at: 'desc' }
		});
	},
	create: async (data) => {
		return await prisma.rating.create({ data });
	},
	averageByClass: async (class_id) => {
		const ratings = await prisma.rating.findMany({ where: { class_id: Number(class_id) } });
		if (ratings.length === 0) return null;
		const avg = ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length;
		return avg;
	},
	averageByInstructor: async (instructor_id) => {
		const ratings = await prisma.rating.findMany({ where: { instructor_id: Number(instructor_id) } });
		if (ratings.length === 0) return null;
		const avg = ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length;
		return avg;
	}
};
