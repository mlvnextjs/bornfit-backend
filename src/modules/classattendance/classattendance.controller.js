import nodemailer from 'nodemailer';
import prisma from '../../config/database.js';
import { classAttendanceRepository } from './classattendance.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';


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
			include: { member: true, class: { include: { event_plan: true, instructor: true, trainer: true } } }
		});
		// Kirim email ke setiap member
		for (const attendance of attendances) {
			const user = attendance.member;
			const kelas = attendance.class;
			if (!user?.email) continue;
			const instructorOrTrainer = kelas.instructor || kelas.trainer;
			const instructorOrTrainerRole = kelas.instructor ? 'Instructor' : 'Trainer';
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
					<p>${instructorOrTrainerRole}: ${instructorOrTrainer?.name || '-'}</p>
					<p>Jika ada pertanyaan, hubungi admin BornFit.</p>
					<br>
					<p>Salam sehat,</p>
					<p><strong>BornFit</strong></p>
				`,
			});
		}
		return await logAndRespond({
			res,
			success: true,
			message: 'Email pengingat kelas besok sudah dikirim ke semua member.',
			data: null,
			logParams: {
				action: 'send',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `sent class reminder emails`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: null,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Sent class reminder emails successfully`,
			},
			statusCode: 200
		});
	} catch (err) {
		return await logAndRespond({
			res,
			success: false,
			message: cleanPrismaError(err),
			data: null,
			logParams: {
				action: 'send',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `send class reminder emails failed`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: null,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Error sending class reminder emails: ${cleanPrismaError(err)}`,
			},
			statusCode: 500
		});
	}
};
// Utility: Hitung sisa sesi harian dan bulanan member
export const getMemberSessionLimit = async (req, res) => {
	try {
		const member_id = req.user?.id;
		if (!member_id) return await logAndRespond({
			res,
			success: false,
			message: 'member_id wajib diisi',
			data: null,
			logParams: {
				action: 'fetch',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `fetch member session limit failed - member_id required`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: null,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Member session limit fetch failed: member_id is required`,
			},
			statusCode: 400
		});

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
		return await logAndRespond({
			res,
			success: true,
			message: 'Member session limit fetched',
			data: result,
			logParams: {
				action: 'fetch',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `fetched member session limit`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: null,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Fetched member session limit successfully for member ${member_id}`,
			},
			statusCode: 200
		});
	} catch (err) {
		return await logAndRespond({
			res,
			success: false,
			message: cleanPrismaError(err),
			data: null,
			logParams: {
				action: 'fetch',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `fetch member session limit failed`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: null,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Error fetching member session limit: ${cleanPrismaError(err)}`,
			},
			statusCode: 500
		});
	}
};
// Check-in class endpoint
export const checkinClass = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return await logAndRespond({
			res,
			success: false,
			message: 'attendance_id dan member_id wajib diisi',
			data: null,
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId || null,
				flag_name: `checkin class failed - required fields missing`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Check-in failed: attendance_id and member_id are required`,
			},
			statusCode: 400
		});

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return await logAndRespond({
			res,
			success: false,
			message: 'Booking tidak ditemukan',
			data: null,
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `checkin class failed - booking not found`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Check-in failed: booking with id ${attendanceId} not found`,
			},
			statusCode: 404
		});
		if (attendance.member_id !== member_id) return await logAndRespond({
			res,
			success: false,
			message: 'Tidak boleh check-in booking orang lain',
			data: null,
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `checkin class failed - unauthorized`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Check-in failed: user ${member_id} cannot check-in booking owned by ${attendance.member_id}`,
			},
			statusCode: 403
		});
		if (attendance.status !== 'booked') return await logAndRespond({
			res,
			success: false,
			message: 'Booking sudah tidak bisa check-in',
			data: null,
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `checkin class failed - invalid status`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Check-in failed: booking status is ${attendance.status}, must be 'booked'`,
			},
			statusCode: 400
		});

		// Update status ke checked_in dan set waktu check-in
		const now = new Date();
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'checked_in', checked_in_at: now, updated_by: req.user?.name || null }
		});
		return await logAndRespond({
			res,
			success: true,
			message: 'Check-in kelas berhasil',
			data: { checked_in_at: now },
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `checkin class success`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Successfully checked in class attendance for booking ${attendanceId}`,
				response_data: { checked_in_at: now },
			},
			statusCode: 200
		});
	} catch (err) {
		return await logAndRespond({
			res,
			success: false,
			message: cleanPrismaError(err),
			data: null,
			logParams: {
				action: 'checkin',
				entity: 'class_attendance',
				entity_id: attendanceId || null,
				flag_name: `checkin class failed - error`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Check-in failed with error: ${cleanPrismaError(err)}`,
			},
			statusCode: 500
		});
	}
};
// Cancel booking endpoint
export const cancelBooking = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return await logAndRespond({
			res,
			success: false,
			message: 'attendance_id dan member_id wajib diisi',
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId || null,
				flag_name: `cancel booking failed - required fields missing`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Cancel booking failed: attendance_id and member_id are required`,
			},
			statusCode: 400
		});

		const auth_user_id = req.user?.id ? String(req.user?.id) : null;
		const nowUtc = new Date();
		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return await logAndRespond({
			res,
			success: false,
			message: 'Booking tidak ditemukan',
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `cancel booking failed - booking not found`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Cancel booking failed: booking with id ${attendanceId} not found`,
			},
			statusCode: 404
		});
		if (attendance.member_id !== member_id) return await logAndRespond({
			res,
			success: false,
			message: 'Tidak boleh membatalkan booking orang lain',
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `cancel booking failed - unauthorized`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Cancel booking failed: user ${member_id} cannot cancel booking owned by ${attendance.member_id}`,
			},
			statusCode: 403
		});
		if (attendance.status !== 'booked') return await logAndRespond({
			res,
			success: false,
			message: 'Booking sudah tidak bisa dibatalkan',
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `cancel booking failed - invalid status`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Cancel booking failed: booking status is ${attendance.status}, must be 'booked'`,
			},
			statusCode: 400
		});

		// Update status ke Cancelled
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'Cancelled', updated_by: auth_user_id, updated_at: nowWib }
		});
		return await logAndRespond({
			res,
			success: true,
			message: 'Booking berhasil dibatalkan',
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `cancel booking success`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Successfully cancelled booking ${attendanceId}`,
			},
			statusCode: 200
		});
	} catch (err) {
		return await logAndRespond({
			res,
			success: false,
			message: cleanPrismaError(err),
			data: null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId || null,
				flag_name: `cancel booking failed - error`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Cancel booking failed with error: ${cleanPrismaError(err)}`,
			},
			statusCode: 500
		});
	}
};

// Booking class endpoint sesuai flow bisnis
export const bookClass = async (req, res) => {
	try {
		const { class_id } = req.body;
		const member_id = req.user?.id;
		if (!class_id || !member_id) return await logAndRespond({
			res,
			success: false,
			message: 'class_id dan member_id wajib diisi',
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: null,
				flag_name: `book class failed - required fields missing`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed: class_id and member_id are required`,
			},
			statusCode: 400
		});

		const auth_user_id = req.user?.id ? String(req.user?.id) : null;
		const nowUtc = new Date();
		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);

		// Ambil data class dan event plan
		const kelas = await prisma.class.findUnique({
			where: { id: Number(class_id) },
			include: { event_plan: true, attendances: true }
		});
		if (!kelas) return await logAndRespond({
			res,
			success: false,
			message: 'Class tidak ditemukan',
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: class_id,
				flag_name: `book class failed - class not found`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed: class with id ${class_id} not found`,
			},
			statusCode: 404
		});

		// Validasi slot kelas
		const totalBooked = kelas.attendances.filter(a => a.status === 'booked' || a.status === 'checked_in').length;
		if (totalBooked >= kelas.event_plan.max_visitor) {
			return await logAndRespond({
				res,
				success: false,
				message: 'Slot kelas sudah penuh',
				data: null,
				logParams: {
					action: 'book',
					entity: 'class_attendance',
					entity_id: class_id,
					flag_name: `book class failed - slot full`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Book class failed: class ${class_id} is full (${totalBooked}/${kelas.event_plan.max_visitor} slots taken)`,
				},
				statusCode: 400
			});
		}

		// Validasi akses member
		const user = await prisma.user.findUnique({ where: { id: member_id } });
		if (!user) return await logAndRespond({
			res,
			success: false,
			message: 'Member tidak ditemukan',
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: class_id,
				flag_name: `book class failed - member not found`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed: member with id ${member_id} not found`,
			},
			statusCode: 404
		});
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
		if (!hasAccess) return await logAndRespond({
			res,
			success: false,
			message: 'Akses member tidak valid untuk kelas ini',
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: class_id,
				flag_name: `book class failed - invalid member access`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed: member ${member_id} does not have access to class ${class_id} (class type: ${kelas.class_type})`,
			},
			statusCode: 403
		});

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
		if (!canBook) return await logAndRespond({
			res,
			success: false,
			message: 'Limit sesi harian/bulanan sudah habis',
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: class_id,
				flag_name: `book class failed - session limit exceeded`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed: member ${member_id} has exceeded daily/monthly session limits for class ${class_id}`,
			},
			statusCode: 400
		});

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
		return await logAndRespond({
			res,
			success: true,
			message: 'Booking kelas berhasil',
			data: attendance,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: attendance.id,
				flag_name: `book class success`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Successfully booked class ${class_id} for member ${member_id}, attendance id: ${attendance.id}`,
				response_data: attendance,
			},
			statusCode: 201
		});
	} catch (err) {
		return await logAndRespond({
			res,
			success: false,
			message: cleanPrismaError(err),
			data: null,
			logParams: {
				action: 'book',
				entity: 'class_attendance',
				entity_id: class_id || null,
				flag_name: `book class failed - error`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Book class failed with error: ${cleanPrismaError(err)}`,
			},
			statusCode: 500
		});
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
			return await logAndRespond({
				res,
				success: true,
				message: 'Class attendances paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: null,
					flag_name: `fetched class attendances paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched class attendances paginated successfully - page: ${page}, limit: ${limit}, search: ${search || 'N/A'}`,
				},
				statusCode: 200
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: null,
					flag_name: `fetch class attendances paginated failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching class attendances paginated: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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
			return await logAndRespond({
				res,
				success: true,
				message: 'Class attendances paginated fetched',
				data: result,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: null,
					flag_name: `fetched class attendances paginated`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched class attendances paginated successfully - page: ${page}, limit: ${limit}, search: ${search || 'N/A'}`,
				},
				statusCode: 200
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: null,
					flag_name: `fetch class attendances paginated failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.query,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching class attendances paginated: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	getById: async (req, res) => {
		try {
			const attendance = await classAttendanceRepository.findById(req.params.id);
			if (!attendance) return await logAndRespond({
				res,
				success: false,
				message: 'Attendance not found',
				data: null,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `fetch class attendance by id failed - not found`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class attendance with id ${req.params.id} not found`,
				},
				statusCode: 404
			});
			return await logAndRespond({
				res,
				success: true,
				message: 'Attendance fetched',
				data: attendance,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `fetched class attendance by id`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Fetched class attendance with id ${req.params.id} successfully`,
					response_data: attendance,
				},
				statusCode: 200
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'fetch',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `fetch class attendance by id failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error fetching class attendance by id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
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

			const member = await prisma.user.findUnique({ where: { id: newAttendance.member_id } });
			return await logAndRespond({
				res,
				success: true,
				message: 'Attendance created successfully',
				data: newAttendance,
				logParams: {
					action: 'insert',
					entity: 'class_attendance',
					entity_id: newAttendance.id,
					flag_name: `create class attendance for user: ${member?.name || newAttendance.member_id}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Created class attendance for user: ${member?.name || newAttendance.member_id} successfully`,
					response_data: newAttendance,
				},
				statusCode: 201
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'insert',
					entity: 'class_attendance',
					entity_id: null,
					flag_name: `create class attendance failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error creating class attendance: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	update: async (req, res) => {
		try {
			const existing = await classAttendanceRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class attendance not found',
					data: null,
					logParams: {
						action: 'update',
						entity: 'class_attendance',
						entity_id: req.params.id,
						flag_name: `update class attendance failed - not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.body,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Class attendance with id ${req.params.id} not found for update`,
					},
					statusCode: 404
				});
			}

			const user = req.user;
			const auth_user_id = req.user?.id ? String(req.user?.id) : null;
			const nowUtc = new Date();
			const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			const updated = await classAttendanceRepository.update(req.params.id, data);

			const changes = {
				before: existing,
				after: updated,
			};
			const member = await prisma.user.findUnique({ where: { id: updated.member_id } });
			return await logAndRespond({
				res,
				success: true,
				message: 'Attendance updated successfully',
				data: updated,
				logParams: {
					action: 'update',
					entity: 'class_attendance',
					entity_id: updated.id,
					flag_name: `update class attendance for user: ${member?.name || updated.member_id}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					changes,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Updated class attendance for user: ${member?.name || updated.member_id} successfully`,
					response_data: updated,
				},
				statusCode: 200
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'update',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `update class attendance failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error updating class attendance with id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
	delete: async (req, res) => {
		try {
			const existing = await classAttendanceRepository.findById(req.params.id);
			if (!existing) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class attendance not found',
					data: null,
					logParams: {
						action: 'delete',
						entity: 'class_attendance',
						entity_id: req.params.id,
						flag_name: `delete class attendance failed - not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.params,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Class attendance with id ${req.params.id} not found for deletion`,
					},
					statusCode: 404
				});
			}

			await classAttendanceRepository.softDelete(req.params.id, req.user?.id || 'system');
			const member = await prisma.user.findUnique({ where: { id: existing.member_id } });
			
			return await logAndRespond({
				res,
				success: true,
				message: 'Attendance deleted',
				data: null,
				logParams: {
					action: 'delete',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `delete class attendance for user: ${member?.name || existing.member_id}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class attendance soft deleted successfully`,
					response_data: { id: req.params.id, deleted_at: new Date() }
				},
				statusCode: 200
			});
		} catch (err) {
			return await logAndRespond({
				res,
				success: false,
				message: cleanPrismaError(err),
				data: null,
				logParams: {
					action: 'delete',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `delete class attendance failed`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.params,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Error deleting class attendance with id ${req.params.id}: ${cleanPrismaError(err)}`,
				},
				statusCode: 500
			});
		}
	},
};
