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
				subject: `Reminder: Class ${kelas.event_plan?.name || ''} tomorrow!`,
				html: `
					<p>Hello ${user.name},</p>
					<p>Just a reminder that you’ve booked the class <strong>${kelas.event_plan?.name || ''}</strong> on <strong>${kelas.class_date.toLocaleString('en-US')}</strong>.</p>
					<p>${instructorOrTrainerRole}: ${instructorOrTrainer?.name || '-'}</p>
					<p>If you have any questions, please contact the BornFit admin.</p>
					<br>
					<p>Stay healthy,</p>
					<p><strong>BornFit</strong></p>
				`,
			});
		}
		return await logAndRespond({
			res,
			success: true,
			message: 'Class reminder emails have been sent to all members.',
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
// Utility: Calculate remaining daily and monthly sessions for a member
export const getMemberSessionLimit = async (req, res) => {
	try {
		const member_id = req.user?.id;
		if (!member_id) return await logAndRespond({
			res,
			success: false,
			message: 'member_id is required',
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
			message: 'Booking not found',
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

		const role_user = req.user?.role ? String(req.user?.role).toLowerCase() : null;
		if (role_user !== "member" && attendance.member_id !== member_id) return await logAndRespond({
			res,
			success: false,
			message: 'Not allowed to check-in for someone else\'s booking',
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
			message: 'Booking can no longer be checked in',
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
			message: 'Class check-in successful',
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
// Helper: Promote member from waiting list to booked
const promoteFromWaitingList = async (classId, req) => {
	try {
		// Get class with attendances
		const kelas = await prisma.class.findUnique({
			where: { id: classId },
			include: { 
				event_plan: true, 
				attendances: {
					where: {
						deleted_at: null
					},
					include: {
						member: true
					}
				}
			}
		});
		
		if (!kelas) return null;
		
		// Check if there's available slot
		const totalBooked = kelas.attendances.filter(a => a.status === 'booked' || a.status === 'checked_in').length;
		const availableSlots = kelas.event_plan.max_visitor - totalBooked;
		
		if (availableSlots <= 0) return null;
		
		// Get waiting list sorted by position
		const waitingList = kelas.attendances
			.filter(a => a.status === 'waiting_list')
			.sort((a, b) => (a.waiting_list_position || 999) - (b.waiting_list_position || 999));
		
		if (waitingList.length === 0) return null;
		
		// Promote first person in waiting list
		const toPromote = waitingList[0];
		const nowUtc = new Date();
		const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
		
		await prisma.classAttendance.update({
			where: { id: toPromote.id },
			data: { 
				status: 'booked',
				waiting_list_position: null,
				updated_by: req?.user?.name || 'system',
				updated_at: nowWib
			}
		});
		
		// Update positions for remaining waiting list
		for (let i = 1; i < waitingList.length; i++) {
			await prisma.classAttendance.update({
				where: { id: waitingList[i].id },
				data: {
					waiting_list_position: i,
					updated_by: 'system',
					updated_at: nowWib
				}
			});
		}
		
		// Send notification email to promoted member
		if (toPromote.member?.email) {
			try {
				const transporter = nodemailer.createTransport({
					service: 'gmail',
					auth: {
						user: process.env.EMAIL_SENDER,
						pass: process.env.EMAIL_PASSWORD,
					},
				});
				
				await transporter.sendMail({
					from: process.env.EMAIL_SENDER,
					to: toPromote.member.email,
					subject: `Booking Confirmed - ${kelas.name || kelas.event_plan?.name || 'Class'}`,
					html: `
						<p>Hello ${toPromote.member.name},</p>
						<p>Good news! A slot is now available for the class <strong>${kelas.name || kelas.event_plan?.name || 'Class'}</strong>.</p>
						<p>Your booking has been automatically confirmed from the waiting list.</p>
						<p>Date: <strong>${new Date(kelas.class_date).toLocaleDateString('en-US')}</strong></p>
						<p>Time: <strong>${new Date(kelas.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</strong></p>
						<br>
						<p>See you in class!</p>
						<p><strong>BornFit</strong></p>
					`,
				});
			} catch (emailErr) {
				console.error('Error sending promotion email:', emailErr);
			}
		}
		
		// Log the promotion
		await logAudit({
			action: 'promote',
			entity: 'class_attendance',
			entity_id: toPromote.id,
			flag_name: `promoted from waiting list`,
			user_name: req?.user?.name || 'system',
			user_email: req?.user?.email || null,
			user_id: req?.user?.id ? String(req.user.id) : null,
			request_body: { class_id: classId },
			ip_address: getClientIp(req),
			user_agent: getUserAgent(req),
			message: `Promoted member ${toPromote.member_id} from waiting list position 1 to booked for class ${classId}`,
			response_data: null,
		});
		
		return toPromote;
	} catch (err) {
		console.error('Error promoting from waiting list:', err);
		return null;
	}
};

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
			message: 'Booking not found',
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
			message: 'Not allowed to cancel someone else\'s booking',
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
			message: 'Booking can no longer be cancelled',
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
			data: { status: 'cancelled', updated_by: auth_user_id, updated_at: nowWib }
		});
		
		// Try to promote from waiting list
		const promoted = await promoteFromWaitingList(attendance.class_id, req);
		
		const responseMessage = promoted 
			? `The booking has been successfully cancelled. A member from the waiting list has been promoted.`
			: 'The booking has been successfully cancelled.';
		
		return await logAndRespond({
			res,
			success: true,
			message: responseMessage,
			data: promoted ? { promoted_member_id: promoted.member_id, promoted_attendance_id: promoted.id } : null,
			logParams: {
				action: 'cancel',
				entity: 'class_attendance',
				entity_id: attendanceId,
				flag_name: `cancel booking success${promoted ? ' - waiting list promoted' : ''}`,
				user_name: req.user?.name || 'system',
				user_email: req.user?.email || null,
				user_id: req.user?.id ? String(req.user?.id) : null,
				request_body: req.body,
				ip_address: getClientIp(req),
				user_agent: getUserAgent(req),
				message: `Successfully cancelled booking ${attendanceId}${promoted ? `, promoted member ${promoted.member_id}` : ''}`,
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
			message: 'Class not found',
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
		const isFull = totalBooked >= kelas.event_plan.max_visitor;
		
		// Jika kelas penuh, masukkan ke waiting list
		if (isFull) {
			// Hitung posisi waiting list
			const waitingListCount = kelas.attendances.filter(a => a.status === 'waiting_list').length;
			const waitingListPosition = waitingListCount + 1;
			
			const attendance = await prisma.classAttendance.create({
				data: {
					class_id: kelas.id,
					member_id,
					status: 'waiting_list',
					waiting_list_position: waitingListPosition,
					created_by: auth_user_id,
					updated_by: auth_user_id,
					created_at: nowWib,
					updated_at: nowWib
				}
			});
			
			return await logAndRespond({
				res,
				success: true,
				message: `The class is full. You are on the waiting list at position #${waitingListPosition}`,
				data: { 
					...attendance, 
					is_waiting_list: true,
					message: 'You will be automatically promoted if someone cancels their booking'
				},
				logParams: {
					action: 'book',
					entity: 'class_attendance',
					entity_id: attendance.id,
					flag_name: `book class - added to waiting list`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class ${class_id} is full. Added member ${member_id} to waiting list position ${waitingListPosition}, attendance id: ${attendance.id}`,
					response_data: attendance,
				},
				statusCode: 201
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
			message: 'Your daily/monthly session limit has been reached',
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
			
			// Validasi class_id dan member_id
			if (!data.class_id || !data.member_id) {
				return await logAndRespond({
					res,
					success: false,
					message: 'class_id and member_id are required',
					data: null,
					logParams: {
						action: 'insert',
						entity: 'class_attendance',
						entity_id: null,
						flag_name: `create class attendance failed - required fields missing`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.body,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Create class attendance failed: class_id and member_id are required`,
					},
					statusCode: 400
				});
			}

			// Ambil data class dan event plan untuk validasi kuota
			const kelas = await prisma.class.findUnique({
				where: { id: Number(data.class_id) },
				include: { 
					event_plan: true, 
					attendances: {
						where: {
							deleted_at: null
						}
					}
				}
			});

			if (!kelas) {
				return await logAndRespond({
					res,
					success: false,
					message: 'Class not found',
					data: null,
					logParams: {
						action: 'insert',
						entity: 'class_attendance',
						entity_id: null,
						flag_name: `create class attendance failed - class not found`,
						user_name: req.user?.name || 'system',
						user_email: req.user?.email || null,
						user_id: req.user?.id ? String(req.user?.id) : null,
						request_body: req.body,
						ip_address: getClientIp(req),
						user_agent: getUserAgent(req),
						message: `Create class attendance failed: class with id ${data.class_id} not found`,
					},
					statusCode: 404
				});
			}

			// Hitung jumlah attendance yang sudah booked atau checked_in
			const totalBooked = kelas.attendances.filter(a => a.status === 'booked' || a.status === 'checked_in').length;
			const maxVisitor = kelas.event_plan.max_visitor;
			const isFull = totalBooked >= maxVisitor;

			// Jika kelas penuh DAN status yang diminta adalah 'booked', masukkan ke waiting list
			let finalStatus = data.status || 'booked';
			let waitingListPosition = null;
			let responseMessage = 'Attendance created successfully';

			if (isFull && (finalStatus === 'booked' || finalStatus.toLowerCase() === 'booked')) {
				// Hitung posisi waiting list
				const waitingListCount = kelas.attendances.filter(a => a.status === 'waiting_list').length;
				waitingListPosition = waitingListCount + 1;
				finalStatus = 'waiting_list';
				responseMessage = `The class is full (${totalBooked}/${maxVisitor}). The member has been added to the waiting list at position #${waitingListPosition}`;
			}

			// Buat attendance dengan status yang sudah disesuaikan
			data.status = finalStatus;
			data.waiting_list_position = waitingListPosition;
			data.created_by = auth_user_id;
			data.updated_by = auth_user_id;
			data.created_at = nowWib;
			data.updated_at = nowWib;
			const newAttendance = await classAttendanceRepository.create(data);

			const member = await prisma.user.findUnique({ where: { id: newAttendance.member_id } });
			return await logAndRespond({
				res,
				success: true,
				message: responseMessage,
				data: {
					...newAttendance,
					is_waiting_list: finalStatus === 'waiting_list',
					class_capacity: `${totalBooked}/${maxVisitor}`
				},
				logParams: {
					action: 'insert',
					entity: 'class_attendance',
					entity_id: newAttendance.id,
					flag_name: `create class attendance for user: ${member?.name || newAttendance.member_id}${finalStatus === 'waiting_list' ? ' - added to waiting list' : ''}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Created class attendance for user: ${member?.name || newAttendance.member_id}${finalStatus === 'waiting_list' ? ` in waiting list position ${waitingListPosition}` : ''} successfully`,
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
			
			const newClassId = req.body.class_id || existing.class_id;
			const newStatus = req.body.status || existing.status;
			let responseMessage = 'Attendance updated successfully';
			let promoted = null;
			
			// Validasi kuota jika status akan diubah ke 'booked' atau class_id berubah
			const statusChangingToBooked = (newStatus === 'booked' || newStatus.toLowerCase() === 'booked') && existing.status !== 'booked';
			const classIdChanged = req.body.class_id && Number(req.body.class_id) !== existing.class_id;
			
			if (statusChangingToBooked || (classIdChanged && (newStatus === 'booked' || newStatus.toLowerCase() === 'booked'))) {
				// Ambil data class untuk validasi kuota
				const kelas = await prisma.class.findUnique({
					where: { id: Number(newClassId) },
					include: { 
						event_plan: true, 
						attendances: {
							where: {
								deleted_at: null,
								// Exclude current attendance from count
								id: { not: Number(req.params.id) }
							}
						}
					}
				});

				if (!kelas) {
					return await logAndRespond({
						res,
						success: false,
						message: 'Class not found',
						data: null,
						logParams: {
							action: 'update',
							entity: 'class_attendance',
							entity_id: req.params.id,
							flag_name: `update class attendance failed - class not found`,
							user_name: req.user?.name || 'system',
							user_email: req.user?.email || null,
							user_id: req.user?.id ? String(req.user?.id) : null,
							request_body: req.body,
							ip_address: getClientIp(req),
							user_agent: getUserAgent(req),
							message: `Update class attendance failed: class with id ${newClassId} not found`,
						},
						statusCode: 404
					});
				}

				// Hitung jumlah attendance yang sudah booked atau checked_in
				const totalBooked = kelas.attendances.filter(a => a.status === 'booked' || a.status === 'checked_in').length;
				const maxVisitor = kelas.event_plan.max_visitor;
				const isFull = totalBooked >= maxVisitor;

				// Jika kelas penuh, ubah status ke waiting_list
				if (isFull) {
					const waitingListCount = kelas.attendances.filter(a => a.status === 'waiting_list').length;
					const waitingListPosition = waitingListCount + 1;
					req.body.status = 'waiting_list';
					req.body.waiting_list_position = waitingListPosition;
					responseMessage = `The class is full (${totalBooked}/${maxVisitor}). The member has been moved to the waiting list at position #${waitingListPosition}`;
				} else {
					// Clear waiting_list_position jika ada slot
					req.body.waiting_list_position = null;
				}
			}

			const data = { ...req.body, updated_by: auth_user_id, updated_at: nowWib };
			const updated = await classAttendanceRepository.update(req.params.id, data);

			// If status changed to cancelled from booked/checked_in, try to promote from waiting list
			if (req.body.status === 'cancelled' && ['booked', 'checked_in'].includes(existing.status)) {
				promoted = await promoteFromWaitingList(updated.class_id, req);
				if (promoted) {
					responseMessage = `Attendance updated successfully. Member dari waiting list telah dipromosikan.`;
				}
			}

			const changes = {
				before: existing,
				after: updated,
			};
			const member = await prisma.user.findUnique({ where: { id: updated.member_id } });
			
			return await logAndRespond({
				res,
				success: true,
				message: responseMessage,
				data: {
					...updated,
					promoted: promoted ? { member_id: promoted.member_id, attendance_id: promoted.id } : null,
					is_waiting_list: updated.status === 'waiting_list'
				},
				logParams: {
					action: 'update',
					entity: 'class_attendance',
					entity_id: updated.id,
					flag_name: `update class attendance for user: ${member?.name || updated.member_id}${promoted ? ' - waiting list promoted' : ''}${updated.status === 'waiting_list' ? ' - to waiting list' : ''}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: req.body,
					changes,
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Updated class attendance for user: ${member?.name || updated.member_id} successfully${promoted ? `, promoted member ${promoted.member_id}` : ''}${updated.status === 'waiting_list' ? ` to waiting list position ${updated.waiting_list_position}` : ''}`,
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

			// Simpan class_id dan status sebelum delete untuk promosi waiting list
			const classId = existing.class_id;
			const wasBookedOrCheckedIn = existing.status === 'booked' || existing.status === 'checked_in';

			await classAttendanceRepository.softDelete(req.params.id, req.user?.id || 'system');
			const member = await prisma.user.findUnique({ where: { id: existing.member_id } });
			
			// Jika attendance yang dihapus statusnya booked/checked_in, promosikan dari waiting list
			let promoted = null;
			let responseMessage = 'Attendance deleted';
			if (wasBookedOrCheckedIn) {
				promoted = await promoteFromWaitingList(classId, req);
				if (promoted) {
					responseMessage = 'Attendance deleted successfully. Member dari waiting list telah dipromosikan.';
				}
			}
			
			return await logAndRespond({
				res,
				success: true,
				message: responseMessage,
				data: promoted ? { 
					promoted: {
						member_id: promoted.member_id,
						attendance_id: promoted.id
					}
				} : null,
				logParams: {
					action: 'delete',
					entity: 'class_attendance',
					entity_id: req.params.id,
					flag_name: `delete class attendance for user: ${member?.name || existing.member_id}${promoted ? ' - waiting list promoted' : ''}`,
					user_name: req.user?.name || 'system',
					user_email: req.user?.email || null,
					user_id: req.user?.id ? String(req.user?.id) : null,
					request_body: { id: req.params.id, deleted_at: new Date(), deleted_by: req.user?.id ? String(req.user?.id) : 'system' },
					ip_address: getClientIp(req),
					user_agent: getUserAgent(req),
					message: `Class attendance soft deleted successfully${promoted ? `, promoted member ${promoted.member_id} from waiting list` : ''}`,
					response_data: { id: req.params.id, deleted_at: new Date(), promoted: promoted ? promoted.id : null }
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
