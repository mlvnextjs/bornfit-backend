import bcrypt from 'bcryptjs';
import { userRepository } from './user.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';

export const userController = {
  getAll: async (req, res) => {
    try {
      const { search, membership, page = 1, limit = 10 } = req.query;
      let users;
      if (search) {
        // Implementasi search sederhana, bisa disesuaikan di repository
        users = await userRepository.findBySearch ? await userRepository.findBySearch(search) : await userRepository.findAll();
      } else {
        users = await userRepository.findAll();
      }
      // Ambil data membership untuk setiap user
      // ...existing code...
      const now = new Date();
      let usersWithMembership = await Promise.all(users.map(async (user) => {
        // Cari membership aktif user
        const membershipDataArr = await membershipRepository.findAll();
        const userMemberships = membershipDataArr.filter(m => m.user_id === user.id);
        // Ambil membership yang paling baru
        let membershipData = userMemberships.length > 0 ? userMemberships[0] : null;
        if (membershipData) {
          if (membershipData.end_date < now && membershipData.is_active) {
            await membershipRepository.update(membershipData.id, { is_active: false });
            membershipData.is_active = false;
          } else if (membershipData.start_date <= now && membershipData.end_date >= now && !membershipData.is_active) {
            await membershipRepository.update(membershipData.id, { is_active: true });
            membershipData.is_active = true;
          }
          user.membership = membershipData;
        }
        return user;
      }));
      // Filter membership status jika ada query membership
      if (membership === 'active') {
        usersWithMembership = usersWithMembership.filter(u => u.membership && u.membership.is_active);
      } else if (membership === 'inactive') {
        usersWithMembership = usersWithMembership.filter(u => u.membership && !u.membership.is_active);
      }
      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginatedUsers = usersWithMembership.slice(startIdx, endIdx);
      res.json({
        page: parseInt(page),
        limit: parseInt(limit),
        total: usersWithMembership.length,
        users: paginatedUsers
      });
    } catch (error) {
      res.status(500).json({ error: 'Internal server error', detail: error.message });
    }
  },
  getById: async (req, res) => {
    try {
      const user = await userRepository.findById(req.params.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      // Ambil data membership user
      // ...existing code...
      const now = new Date();
      const membershipDataArr = await membershipRepository.findAll();
      const userMemberships = membershipDataArr.filter(m => m.user_id === user.id);
      let membershipData = userMemberships.length > 0 ? userMemberships[0] : null;
      if (membershipData) {
        if (membershipData.end_date < now && membershipData.is_active) {
          await membershipRepository.update(membershipData.id, { is_active: false });
          membershipData.is_active = false;
        } else if (membershipData.start_date <= now && membershipData.end_date >= now && !membershipData.is_active) {
          await membershipRepository.update(membershipData.id, { is_active: true });
          membershipData.is_active = true;
        }
        user.membership = membershipData;
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: 'Internal server error', detail: error.message });
    }
  },
  create: async (req, res) => {
    try {
      const data = req.body;
      const hashedPassword = await bcrypt.hash(data.password, 10);
      data.created_by = req.user?.name || null;
      data.updated_by = req.user?.name || null;
      data.password = hashedPassword;
      // Ambil waktu WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      data.created_at = nowWib;
      data.updated_at = nowWib;
      // Auto generate qr_code UUID dan pastikan unik
      let qrCode;
      do {
        qrCode = crypto.randomUUID();
        // Cek apakah sudah ada di database
        var existingQr = await userRepository.findByQrCode ? await userRepository.findByQrCode(qrCode) : null;
      } while (existingQr);
      data.qr_code = qrCode;
      // Handle photo jika ada
      let photoPath = null;
      if (req.file) {
        photoPath = `/uploads/${req.file.filename}`;
        data.photo = photoPath;
      }
      // Validasi email dan phone unik
      const existingEmail = await userRepository.findByEmail && data.email ? await userRepository.findByEmail(data.email) : null;
      if (existingEmail) {
        return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email is already registered' });
      }
      const existingPhone = await userRepository.findByPhone && data.phone ? await userRepository.findByPhone(data.phone) : null;
      if (existingPhone) {
        return res.status(409).json({ code: 'PHONE_EXISTS', message: 'Phone is already registered' });
      }
      const newUser = await userRepository.create(data);
      res.status(201).json(newUser);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  update: async (req, res) => {
    try {
      const existing = await userRepository.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: 'User not found' });
      }
      // Validasi email dan phone unik
      if (req.body.email && req.body.email !== existing.email && userRepository.findByEmail) {
        const userWithEmail = await userRepository.findByEmail(req.body.email);
        if (userWithEmail && userWithEmail.id !== existing.id) {
          return res.status(409).json({ code: 'EMAIL_EXISTS', message: 'Email is already registered to another user' });
        }
      }
      if (req.body.phone && req.body.phone !== existing.phone && userRepository.findByPhone) {
        const userWithPhone = await userRepository.findByPhone(req.body.phone);
        if (userWithPhone && userWithPhone.id !== existing.id) {
          return res.status(409).json({ code: 'PHONE_EXISTS', message: 'Phone is already registered to another user' });
        }
      }
      let photoPath = existing.photo;
      if (req.file) {
        photoPath = `/uploads/${req.file.filename}`;
      }
      // Ambil waktu WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: req.user?.name || null, photo: photoPath, updated_at: nowWib };
      const updated = await userRepository.update(req.params.id, data);
      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  },
  delete: async (req, res) => {
    try {
      const existing = await userRepository.findById(req.params.id);
      if (!existing) {
        return res.status(404).json({ message: 'User not found' });
      }
      // Soft delete: set is_deleted = true
      await userRepository.update(req.params.id, { is_deleted: true });
      res.json({ message: 'User deleted (soft delete)' });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
};
