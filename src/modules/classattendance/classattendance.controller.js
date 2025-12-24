import nodemailer from 'nodemailer';
import prisma from '../../config/database.js';
import { classAttendanceRepository } from './classattendance.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';


// Kirim email pengingat H-1 kelas
export const sendClassReminderEmail = async (req, res) => {
	try {
		// Ambil semua attendance untuk kelas besok
		const now = new Date();
		const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
		const dayAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
		const attendances = await prisma.classAttendance.findMany({
			where: {
				status: 'booked',
				class: {
					class_date: { gte: tomorrow, lt: dayAfter }
				}
			},
			include: { member: true, class: { include: { event_plan: true, instructor: true } } }
		});
		// Kirim email ke setiap member
		for (const attendance of attendances) {
			const user = attendance.member;
			const kelas = attendance.class;
			if (!user?.email) continue;
			const senderEmail = process.env.EMAIL_SENDER;
			const transporter = nodemailer.createTransport({
				service: 'gmail',
				auth: {
					user: senderEmail,
					pass: process.env.EMAIL_PASSWORD,
				},
			});
			await transporter.sendMail({
				from: senderEmail,
				to: user.email,
				subject: `Reminder: Kelas ${kelas.event_plan?.name || ''} besok!`,
				html: `
					<p>Halo ${user.name},</p>
					<p>Jangan lupa, kamu sudah booking kelas <strong>${kelas.event_plan?.name || ''}</strong> pada <strong>${kelas.class_date.toLocaleString('id-ID')}</strong>.</p>
					<p>Instruktur: ${kelas.instructor?.name || '-'}</p>
					<p>Jika ada pertanyaan, hubungi admin BornFit.</p>
					<br>
					<p>Salam sehat,</p>
					<p><strong>BornFit</strong></p>
				`,
			});
		}
		return success(res, 'Email pengingat kelas besok sudah dikirim ke semua member.', null);
	} catch (err) {
		return error(res, cleanPrismaError(err), null, 500);
	}
};
// Utility: Hitung sisa sesi harian dan bulanan member
export const getMemberSessionLimit = async (req, res) => {
	try {
		const member_id = req.user?.id;
		if (!member_id) return error(res, 'member_id wajib diisi', null, 400);

		// Ambil semua event plan yang diikuti member (asumsi relasi via attendance)
		const attendances = await prisma.classAttendance.findMany({
			where: { member_id },
			include: { class: { include: { event_plan: true } } }
		});
		// Ambil event plan unik
		const plans = {};
		attendances.forEach(a => {
			if (a.class?.event_plan) plans[a.class.event_plan.id] = a.class.event_plan;
		});
		const now = new Date();
		const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
		const result = [];
		for (const planId in plans) {
			const plan = plans[planId];
			// Hitung checked_in hari ini
			const dailyUsed = attendances.filter(a => a.class?.event_plan?.id === plan.id && a.status === 'checked_in' && a.checked_in_at && new Date(a.checked_in_at) >= today).length;
			// Hitung checked_in bulan ini
			const monthlyUsed = attendances.filter(a => a.class?.event_plan?.id === plan.id && a.status === 'checked_in' && a.checked_in_at && new Date(a.checked_in_at) >= firstDay).length;
			result.push({
				event_plan_id: plan.id,
				event_plan_name: plan.name,
				daily_limit: plan.unlimited_daily_session ? 'Unlimited' : plan.daily_limit - dailyUsed,
				monthly_limit: plan.unlimited_monthly_session ? 'Unlimited' : plan.monthly_limit - monthlyUsed
			});
		}
		return success(res, 'Member session limit fetched', result);
	} catch (err) {
		return error(res, cleanPrismaError(err), null, 500);
	}
};
// Check-in class endpoint
export const checkinClass = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return error(res, 'attendance_id dan member_id wajib diisi', null, 400);

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return error(res, 'Booking tidak ditemukan', null, 404);
		if (attendance.member_id !== member_id) return error(res, 'Tidak boleh check-in booking orang lain', null, 403);
		if (attendance.status !== 'booked') return error(res, 'Booking sudah tidak bisa check-in', null, 400);

		// Update status ke checked_in dan set waktu check-in
		const now = new Date();
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'checked_in', checked_in_at: now, updated_by: req.user?.name || null }
		});
		return success(res, 'Check-in kelas berhasil', { checked_in_at: now });
	} catch (err) {
		return error(res, cleanPrismaError(err), null, 500);
	}
};
// Cancel booking endpoint
export const cancelBooking = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return error(res, 'attendance_id dan member_id wajib diisi', null, 400);

		const auth_user_id = req.user?.id ? String(req.user?.id) : null;
		const nowUtc = new Date();
		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return error(res, 'Booking tidak ditemukan', null, 404);
		if (attendance.member_id !== member_id) return error(res, 'Tidak boleh membatalkan booking orang lain', null, 403);
		if (attendance.status !== 'booked') return error(res, 'Booking sudah tidak bisa dibatalkan', null, 400);

		// Update status ke Cancelled
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'Cancelled', updated_by: auth_user_id, updated_at: nowWib }
		});
		return success(res, 'Booking berhasil dibatalkan', null);
	} catch (err) {
		return error(res, cleanPrismaError(err), null, 500);
	}
};

// Booking class endpoint sesuai flow bisnis
export const bookClass = async (req, res) => {
	try {
		const { class_id } = req.body;
		const member_id = req.user?.id;
		if (!class_id || !member_id) return error(res, 'class_id dan member_id wajib diisi', null, 400);

		const auth_user_id = req.user?.id ? String(req.user?.id) : null;
		const nowUtc = new Date();
		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

		// Ambil data class dan event plan
		const kelas = await prisma.class.findUnique({
			where: { id: Number(class_id) },
			include: { event_plan: true, attendances: true }
		});
		if (!kelas) return error(res, 'Class tidak ditemukan', null, 404);

		// Validasi slot kelas
		const totalBooked = kelas.attendances.filter(a => a.status === 'booked' || a.status === 'checked_in').length;
		if (totalBooked >= kelas.event_plan.max_visitor) {
			return error(res, 'Slot kelas sudah penuh', null, 400);
		}

		// Validasi akses member
		const user = await prisma.user.findUnique({ where: { id: member_id } });
		if (!user) return error(res, 'Member tidak ditemukan', null, 404);
		let hasAccess = false;
		if (kelas.class_type === 'Membership Only') {
			const membership = await prisma.membership.findFirst({ where: { user_id: member_id, is_active: true } });
			hasAccess = !!membership;
		} else if (kelas.class_type === 'Free') {
			hasAccess = true;
		} else if (kelas.class_type === 'Both') {
			const membership = await prisma.membership.findFirst({ where: { user_id: member_id, is_active: true } });
			// Cek apakah punya event plan (bisa custom logic jika ada relasi event plan di user)
			hasAccess = !!membership; // extend logic jika ada event plan
		}
		if (!hasAccess) return error(res, 'Akses member tidak valid untuk kelas ini', null, 403);

		// Validasi limit sesi
		const plan = kelas.event_plan;
		let canBook = true;
		if (!plan.unlimited_daily_session) {
			// Hitung booking hari ini
			const today = new Date();
			today.setHours(0,0,0,0);
			const bookedToday = await prisma.classAttendance.count({
				where: {
					member_id,
					checked_in_at: { gte: today },
					status: 'checked_in'
				}
			});
			if (bookedToday >= plan.daily_limit) canBook = false;
		}
		if (!plan.unlimited_monthly_session) {
			// Hitung booking bulan ini
			const now = new Date();
			const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
			const bookedMonth = await prisma.classAttendance.count({
				where: {
					member_id,
					checked_in_at: { gte: firstDay },
					status: 'checked_in'
				}
			});
			if (bookedMonth >= plan.monthly_limit) canBook = false;
		}
		if (!canBook) return error(res, 'Limit sesi harian/bulanan sudah habis', null, 400);

		// Buat booking
		const attendance = await prisma.classAttendance.create({
			data: {
				class_id: kelas.id,
				member_id,
				status: 'booked',
				created_by: auth_user_id,
				updated_by: auth_user_id,
				created_at: nowWib,
				updated_at: nowWib
			}
		});
		return success(res, 'Booking kelas berhasil', attendance, 201);
	} catch (err) {
		return error(res, cleanPrismaError(err), null, 500);
	}
};

export const classAttendanceController = {
	getAll: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			let result;
			if (search) {
				result = await classAttendanceRepository.findBySearchPaginated(search, { page, limit });
			} else {
				result = await classAttendanceRepository.findAllPaginated({ page, limit });
			}
			return success(res, 'Class attendances paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getAllPaginated: async (req, res) => {
		try {
			const page = parseInt(req.query.page) || 1;
			const limit = parseInt(req.query.limit) || 10;
			const search = req.query.search;
			let result;
			if (search) {
				result = await classAttendanceRepository.findBySearchPaginated(search, { page, limit });
			} else {
				result = await classAttendanceRepository.findAllPaginated({ page, limit });
			}
			return success(res, 'Class attendances paginated fetched', result);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	getById: async (req, res) => {
		try {
			const attendance = await classAttendanceRepository.findById(req.params.id);
			if (!attendance) return error(res, 'Attendance not found', null, 404);
			return success(res, 'Attendance fetched', attendance);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			data.created_by = auth_user_id;
			data.updated_by = auth_user_id;
			data.created_at = nowWib;
			data.updated_at = nowWib;
			const newAttendance = await classAttendanceRepository.create(data);
			
			// Log audit trail
			const member = await prisma.user.findUnique({ where: { id: newAttendance.member_id } });
			await logAudit({
				action: 'insert',
				entity: 'class_attendance',
				entity_id: newAttendance.id,
				flag_name: `create class attendance for user: ${member?.name || newAttendance.member_id}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: auth_user_id,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Attendance created successfully', newAttendance, 201);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	update: async (req, res) => {
		try {
			const existing = await classAttendanceRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Class attendance not found', null, 404);
			}
			
			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			const updated = await classAttendanceRepository.update(req.params.id, data);
			
			// Log audit trail
			const changes = {
				before: existing,
				after: updated,
			};
			const member = await prisma.user.findUnique({ where: { id: updated.member_id } });
			await logAudit({
				action: 'update',
				entity: 'class_attendance',
				entity_id: updated.id,
				flag_name: `update class attendance for user: ${member?.name || updated.member_id}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: auth_user_id,
				request_body: req.body,
				changes,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Attendance updated successfully', updated);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await classAttendanceRepository.findById(req.params.id);
			if (!existing) {
				return error(res, 'Class attendance not found', null, 404);
			}
			
			await classAttendanceRepository.delete(req.params.id);
			
			// Log audit trail
			const member = await prisma.user.findUnique({ where: { id: existing.member_id } });
			await logAudit({
				action: 'delete',
				entity: 'class_attendance',
				entity_id: req.params.id,
				flag_name: `delete class attendance for user: ${member?.name || existing.member_id}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id || null,
				request_body: { id: req.params.id },
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
			});
			
			return success(res, 'Attendance deleted', null);
		} catch (err) {
			return error(res, cleanPrismaError(err), null, 500);
		}
	},
};
