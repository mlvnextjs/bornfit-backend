import prisma from '../../config/database.js';

export const reportRepository = {
	classReport: async (startDate, endDate) => {
		// List kelas, total booking, total check-in, peserta hadir/batal, filter tanggal
		const where = {};
		if (startDate && endDate) {
			where.class_date = { gte: new Date(startDate), lte: new Date(endDate) };
		}
		return await prisma.class.findMany({
			where,
			include: {
				attendances: true,
				event_plan: true,
				instructor: true
			}
		});
	},
	memberActivityReport: async (memberId, startDate, endDate) => {
		// Jumlah kelas diikuti, remaining session, kelas favorit, filter tanggal
		const where = { member_id: memberId };
		if (startDate && endDate) {
			where.checked_in_at = { gte: new Date(startDate), lte: new Date(endDate) };
		}
		const attendances = await prisma.classAttendance.findMany({
			where,
			include: { class: true }
		});
		return attendances;
	},
	instructorReport: async (instructorId, startDate, endDate) => {
		// Jumlah kelas diajar, total peserta, filter tanggal
		const where = { instructor_id: instructorId };
		if (startDate && endDate) {
			where.class_date = { gte: new Date(startDate), lte: new Date(endDate) };
		}
		const classes = await prisma.class.findMany({
			where,
			include: { attendances: true }
		});
		return classes;
	},
	revenueReport: async (startDate, endDate) => {
		// Pendapatan per plan, instruktur, hari/minggu/bulan, filter tanggal
		// Asumsi: event_plan ada field price
		const where = {};
		if (startDate && endDate) {
			where.class_date = { gte: new Date(startDate), lte: new Date(endDate) };
		}
		const plans = await prisma.eventPlan.findMany({
			include: { classes: { where, include: { attendances: true } } }
		});
		return plans;
	}
};
