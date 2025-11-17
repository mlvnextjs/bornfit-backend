import nodemailer from 'nodemailer';
import prisma from '../../config/database.js';
import { classAttendanceRepository } from './classattendance.repository.js';


// Kirim email pengingat H-1 kelas
export const sendClassReminderEmail = async (req, res) => {
	try {
		// Ambil semua attendance untuk kelas besok
		const now = new Date();
		const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
		const dayAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2);
		const attendances = await prisma.classAttendance.findMany({
			where: {
				status: 'Booked',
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
		res.json({ message: 'Email pengingat kelas besok sudah dikirim ke semua member.' });
	} catch (err) {
		res.status(500).json({ error: err.message });
	}
};
// Utility: Hitung sisa sesi harian dan bulanan member
export const getMemberSessionLimit = async (req, res) => {
	try {
		const member_id = req.user?.id;
		if (!member_id) return res.status(400).json({ message: 'member_id wajib diisi' });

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
			// Hitung checked-in hari ini
			const dailyUsed = attendances.filter(a => a.class?.event_plan?.id === plan.id && a.status === 'Checked-in' && a.checked_in_at && new Date(a.checked_in_at) >= today).length;
			// Hitung checked-in bulan ini
			const monthlyUsed = attendances.filter(a => a.class?.event_plan?.id === plan.id && a.status === 'Checked-in' && a.checked_in_at && new Date(a.checked_in_at) >= firstDay).length;
			result.push({
				event_plan_id: plan.id,
				event_plan_name: plan.name,
				daily_limit: plan.unlimited_daily_session ? 'Unlimited' : plan.daily_limit - dailyUsed,
				monthly_limit: plan.unlimited_monthly_session ? 'Unlimited' : plan.monthly_limit - monthlyUsed
			});
		}
		res.json(result);
	} catch (err) {
		res.status(500).json({ message: err.message });
	}
};
// Check-in class endpoint
export const checkinClass = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return res.status(400).json({ message: 'attendance_id dan member_id wajib diisi' });

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return res.status(404).json({ message: 'Booking tidak ditemukan' });
		if (attendance.member_id !== member_id) return res.status(403).json({ message: 'Tidak boleh check-in booking orang lain' });
		if (attendance.status !== 'Booked') return res.status(400).json({ message: 'Booking sudah tidak bisa check-in' });

		// Update status ke Checked-in dan set waktu check-in
		const now = new Date();
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'Checked-in', checked_in_at: now, updated_by: req.user?.name || null }
		});
		return res.json({ message: 'Check-in kelas berhasil', checked_in_at: now });
	} catch (err) {
		res.status(500).json({ message: err.message });
	}
};
// Cancel booking endpoint
export const cancelBooking = async (req, res) => {
	try {
		const attendanceId = req.body.attendance_id;
		const member_id = req.user?.id;
		if (!attendanceId || !member_id) return res.status(400).json({ message: 'attendance_id dan member_id wajib diisi' });

		// Cari attendance
		const attendance = await prisma.classAttendance.findUnique({ where: { id: Number(attendanceId) } });
		if (!attendance) return res.status(404).json({ message: 'Booking tidak ditemukan' });
		if (attendance.member_id !== member_id) return res.status(403).json({ message: 'Tidak boleh membatalkan booking orang lain' });
		if (attendance.status !== 'Booked') return res.status(400).json({ message: 'Booking sudah tidak bisa dibatalkan' });

		// Update status ke Cancelled
		await prisma.classAttendance.update({
			where: { id: attendance.id },
			data: { status: 'Cancelled', updated_by: req.user?.name || null }
		});
		return res.json({ message: 'Booking berhasil dibatalkan' });
	} catch (err) {
		res.status(500).json({ message: err.message });
	}
};

// Booking class endpoint sesuai flow bisnis
export const bookClass = async (req, res) => {
	try {
		const { class_id } = req.body;
		const member_id = req.user?.id;
		if (!class_id || !member_id) return res.status(400).json({ message: 'class_id dan member_id wajib diisi' });

		// Ambil data class dan event plan
		const kelas = await prisma.class.findUnique({
			where: { id: Number(class_id) },
			include: { event_plan: true, attendances: true }
		});
		if (!kelas) return res.status(404).json({ message: 'Class tidak ditemukan' });

		// Validasi slot kelas
		const totalBooked = kelas.attendances.filter(a => a.status === 'Booked' || a.status === 'Checked-in').length;
		if (totalBooked >= kelas.event_plan.max_visitor) {
			return res.status(400).json({ message: 'Slot kelas sudah penuh' });
		}

		// Validasi akses member
		const user = await prisma.user.findUnique({ where: { id: member_id } });
		if (!user) return res.status(404).json({ message: 'Member tidak ditemukan' });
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
		if (!hasAccess) return res.status(403).json({ message: 'Akses member tidak valid untuk kelas ini' });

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
					status: 'Checked-in'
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
					status: 'Checked-in'
				}
			});
			if (bookedMonth >= plan.monthly_limit) canBook = false;
		}
		if (!canBook) return res.status(400).json({ message: 'Limit sesi harian/bulanan sudah habis' });

		// Buat booking
		const attendance = await prisma.classAttendance.create({
			data: {
				class_id: kelas.id,
				member_id,
				status: 'Booked',
				created_by: user.name,
				updated_by: user.name
			}
		});
		return res.status(201).json({ message: 'Booking kelas berhasil', data: attendance });
	} catch (err) {
		res.status(500).json({ message: err.message });
	}
};

export const classAttendanceController = {
	getAll: async (req, res) => {
		const search = req.query.search;
		let attendances;
		if (search) {
			attendances = await classAttendanceRepository.findBySearch(search);
		} else {
			attendances = await classAttendanceRepository.findAll();
		}
		res.json(attendances);
	},
	getAllPaginated: async (req, res) => {
		const page = parseInt(req.query.page) || 1;
		const limit = parseInt(req.query.limit) || 10;
		const result = await classAttendanceRepository.findAllPaginated({ page, limit });
		res.json(result);
	},
	getById: async (req, res) => {
		const attendance = await classAttendanceRepository.findById(req.params.id);
		if (!attendance) return res.status(404).json({ message: 'Attendance not found' });
		res.json(attendance);
	},
	create: async (req, res) => {
		try {
			const data = req.body;
			const user = req.user;
			data.created_by = user?.name || null;
			data.updated_by = user?.name || null;
			const newAttendance = await classAttendanceRepository.create(data);
			res.status(201).json(newAttendance);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	update: async (req, res) => {
		try {
			const user = req.user;
			const data = { ...req.body, updated_by: user?.name || null };
			const updated = await classAttendanceRepository.update(req.params.id, data);
			res.json(updated);
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
	delete: async (req, res) => {
		try {
			await classAttendanceRepository.delete(req.params.id);
			res.json({ message: 'Attendance deleted' });
		} catch (err) {
			res.status(500).json({ message: err.message });
		}
	},
};
