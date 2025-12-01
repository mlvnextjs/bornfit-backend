import bcrypt from 'bcryptjs';
import { userRepository } from './user.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import crypto from 'crypto';

export const userController = {
  getAll: async (req, res) => {
    try {
      const { search, membership, role, exclude_role, page = 1, limit = 10 } = req.query;
      let users;
      if (search && userRepository.findBySearch) {
        users = await userRepository.findBySearch(search);
      } else if (role) {
        users = await userRepository.findByFilter({ role });
      } else if (exclude_role) {
        users = await userRepository.findByFilter({ exclude_role });
      } else {
        users = await userRepository.findAll();
      }
      // Ambil data membership untuk setiap user
      const now = new Date();
      let usersWithMembership = await Promise.all(users.map(async (user) => {
        const membershipDataArr = await membershipRepository.findAll();
        const userMemberships = membershipDataArr.filter(m => m.user_id === user.id);
        let membershipData = null;
        if (membership === 'active') {
          membershipData = userMemberships.find(m => m.is_active);
        } else if (membership === 'inactive') {
          membershipData = userMemberships.find(m => !m.is_active);
        } else {
          // default: ambil membership terbaru
          membershipData = userMemberships.length > 0 ? userMemberships[0] : null;
        }
        if (membershipData) {
          if (membershipData.end_date < now && membershipData.is_active) {
            await membershipRepository.update(membershipData.id, { is_active: false });
            membershipData.is_active = false;
          } else if (membershipData.start_date <= now && membershipData.end_date >= now && !membershipData.is_active) {
            await membershipRepository.update(membershipData.id, { is_active: true });
            membershipData.is_active = true;
          }
          user.membership = membershipData;
        } else {
          user.membership = null;
        }
        return user;
      }));
      // Filter user yang punya membership sesuai filter
      if (membership === 'active') {
        usersWithMembership = usersWithMembership.filter(u => u.membership && u.membership.is_active);
      } else if (membership === 'inactive') {
        usersWithMembership = usersWithMembership.filter(u => u.membership && !u.membership.is_active);
      }

      // Pagination manual
      const startIdx = (page - 1) * limit;
      const endIdx = startIdx + parseInt(limit);
      const paginatedUsers = usersWithMembership.slice(startIdx, endIdx);
      return success(res, 'Users fetched successfully', {
        page: parseInt(page),
        limit: parseInt(limit),
        total: usersWithMembership.length,
        users: paginatedUsers
      });
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  },
  getById: async (req, res) => {
    try {
      const user = await userRepository.findById(Number(req.params.id));
      if (!user) return error(res, 'User not found', null, 404);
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
      return success(res, 'User fetched successfully', user);
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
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
        return error(res, 'Email is already registered', null, 409);
      }
      const existingPhone = await userRepository.findByPhone && data.phone ? await userRepository.findByPhone(data.phone) : null;
      if (existingPhone) {
        return error(res, 'Phone is already registered', null, 409);
      }
      const newUser = await userRepository.create(data);
      return success(res, 'User created successfully', newUser, 201);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  update: async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await userRepository.findById(id);
      if (!existing) {
        return error(res, 'User not found', null, 404);
      }
      // Validasi email dan phone unik
      if (req.body.email && userRepository.findByEmail) {
        if (req.body.email !== existing.email) {
          const userWithEmail = await userRepository.findByEmail(req.body.email);
          if (userWithEmail && userWithEmail.id !== existing.id) {
            return error(res, 'Email is already registered to another user', null, 409);
          }
        }
      }
      if (req.body.phone && userRepository.findByPhone) {
        if (req.body.phone !== existing.phone) {
          const userWithPhone = await userRepository.findByPhone(req.body.phone);
          if (userWithPhone && userWithPhone.id !== existing.id) {
            return error(res, 'Phone is already registered to another user', null, 409);
          }
        }
      }
      let photoPath = existing.photo;
      console.log("Existing photo:", existing.photo);
      console.log("Uploaded file:", req.file);
      if (req.file) {
        photoPath = `/uploads/${req.file.filename}`;
      }
      // Ambil waktu WIB
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: req.user?.name || null, photo: photoPath, updated_at: nowWib };
      const updated = await userRepository.update(id, data);
      console.log("Updated user data:", data);
      return success(res, 'User updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    console.log("Delete user request received");
    const id = Number(req.params.id);
    try {
      console.log("Delete request for user ID:", req.params.id);
      const existing = await userRepository.findById(id);
      console.log("Existing user data:", existing);
      if (!existing) {
        return error(res, 'User not found', null, 404);
      }
      // Soft delete: set is_deleted = true
      await userRepository.update(id, { is_deleted: true });
      console.log("User soft deleted");
      return success(res, 'User deleted (soft delete)', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  }
};
