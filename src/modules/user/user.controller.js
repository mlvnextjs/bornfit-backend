import bcrypt from 'bcryptjs';
import { userRepository } from './user.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import crypto from 'crypto';
import { emailService } from '../../utils/emailService.js';
import { logAudit, getClientIp, getUserAgent } from '../../utils/auditLogger.js';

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
        
        // Ambil membership terbaru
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
        } else {
          user.membership = null;
        }
        return user;
      }));
      
      // Filter user yang punya membership sesuai filter
      if (membership) {
        const membershipFilters = membership.split(',');
        usersWithMembership = usersWithMembership.filter(u => {
          if (!u.membership) return false;
          
          return membershipFilters.some(filter => {
            if (filter === 'active') {
              return u.membership.is_active && u.membership.status.toLowerCase() === 'active';
            } else if (filter === 'inactive') {
              return !u.membership.is_active;
            } else if (filter === 'pending') {
              return u.membership.status.toLowerCase() === 'pending';
            }
            return false;
          });
        });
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
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      data.created_by = auth_user_id;
      data.updated_by = auth_user_id;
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
      
      // Validasi email unik (hanya jika email diisi)
      if (data.email && data.email.trim() !== '') {
        const existingEmail = await userRepository.findByEmail(data.email);
        if (existingEmail) {
          return error(res, 'Email is already registered', null, 409);
        }
      } else {
        // Set null jika email kosong
        data.email = null;
      }
      
      // Validasi phone unik (hanya jika phone diisi)
      if (data.phone && data.phone.trim() !== '') {
        const existingPhone = await userRepository.findByPhone(data.phone);
        if (existingPhone) {
          return error(res, 'Phone is already registered', null, 409);
        }
      } else {
        // Set null jika phone kosong
        data.phone = null;
      }
      
      const newUser = await userRepository.create(data);
      
      // Log audit trail
      await logAudit({
        action: 'insert',
        entity: 'users',
        entity_id: newUser.id,
        flag_name: `insert data user: ${newUser.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { ...req.body, password: '[REDACTED]' }, // Hide password in logs
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      // Auto-send QR code via email jika email valid
      if (newUser.email && emailService.validateEmail(newUser.email)) {
        // Send asynchronously, don't wait
        emailService.sendQRCode({
          email: newUser.email,
          userName: newUser.name,
          qrCodeData: newUser.qr_code
        }).catch(err => {
          console.error('Failed to send QR code email:', err);
        });
      }
      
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
      // Validasi email unik (hanya jika email diisi dan berbeda)
      if (req.body.email && req.body.email.trim() !== '') {
        if (req.body.email !== existing.email) {
          const userWithEmail = await userRepository.findByEmail(req.body.email);
          if (userWithEmail && userWithEmail.id !== existing.id) {
            return error(res, 'Email is already registered to another user', null, 409);
          }
        }
      } else {
        // Set null jika email kosong
        req.body.email = null;
      }
      
      // Validasi phone unik (hanya jika phone diisi dan berbeda)
      if (req.body.phone && req.body.phone.trim() !== '') {
        if (req.body.phone !== existing.phone) {
          const userWithPhone = await userRepository.findByPhone(req.body.phone);
          if (userWithPhone && userWithPhone.id !== existing.id) {
            return error(res, 'Phone is already registered to another user', null, 409);
          }
        }
      } else {
        // Set null jika phone kosong
        req.body.phone = null;
      }
      
      let photoPath = existing.photo;
      if (req.file) {
        photoPath = `/uploads/${req.file.filename}`;
      }
      
      const auth_user_id = req.user?.id ? String(req.user?.id) : null;
      const nowUtc = new Date();
      const nowWib = new Date(nowUtc.getTime() + 7 * 60 * 60 * 1000);
      const data = { ...req.body, updated_by: auth_user_id, photo: photoPath, updated_at: nowWib };
      const updated = await userRepository.update(id, data);
      
      // Log audit trail with changes
      const changes = {
        before: existing,
        after: updated,
      };
      await logAudit({
        action: 'update',
        entity: 'users',
        entity_id: id,
        flag_name: `update data user: ${updated.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: auth_user_id,
        request_body: { ...req.body, password: req.body.password ? '[REDACTED]' : undefined },
        changes,
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'User updated successfully', updated);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },
  delete: async (req, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await userRepository.findById(id);
      if (!existing) {
        return error(res, 'User not found', null, 404);
      }
      // Soft delete: set is_deleted = true
      await userRepository.update(id, { is_deleted: true });
      
      // Log audit trail
      await logAudit({
        action: 'delete',
        entity: 'users',
        entity_id: id,
        flag_name: `delete data user: ${existing.name}`,
        user_name: req.user?.name || 'system',
        user_email: req.user?.email || null,
        user_id: req.user?.id || null,
        request_body: { id, is_deleted: true },
        ip_address: getClientIp(req),
        user_agent: getUserAgent(req),
      });
      
      return success(res, 'User deleted (soft delete)', null);
    } catch (err) {
      return error(res, cleanPrismaError(err), null, 500);
    }
  },

  // QR Code Email Functions
  verifyEmail: async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email || !emailService.validateEmail(email)) {
        return error(res, 'Valid email address is required', null, 400);
      }
      
      const isValid = await emailService.verifyEmail(email);
      
      return success(res, 'Email verification completed', {
        email,
        isValid,
        message: isValid ? 'Email is valid' : 'Email verification failed'
      });
    } catch (err) {
      return error(res, 'Email verification failed. Please check the email address.', { detail: err.message }, 400);
    }
  },

  sendQRCodeToEmail: async (req, res) => {
    try {
      const userId = Number(req.params.id);
      const { email } = req.body;
      
      if (!email || !emailService.validateEmail(email)) {
        return error(res, 'Valid email address is required', null, 400);
      }
      
      const user = await userRepository.findById(userId);
      if (!user) {
        return error(res, 'User not found', null, 404);
      }
      
      if (user.is_deleted) {
        return error(res, 'User account is deleted', null, 400);
      }
      
      if (!user.qr_code) {
        return error(res, 'User does not have a QR code', null, 400);
      }
      
      // Verify email before sending
      const isValid = await emailService.verifyEmail(email);
      if (!isValid) {
        return error(res, 'Email verification failed. Please check the email address.', null, 400);
      }
      
      // Send QR code
      const result = await emailService.sendQRCode({
        email,
        userName: user.name,
        qrCodeData: user.qr_code
      });
      
      // Update user email jika berbeda
      if (user.email !== email) {
        await userRepository.update(userId, { email });
      }
      
      return success(res, 'QR code sent successfully to email', {
        email,
        messageId: result.messageId
      });
    } catch (err) {
      return error(res, 'Failed to send QR code', { detail: err.message }, 500);
    }
  },

  resendQRCode: async (req, res) => {
    try {
      const userId = Number(req.params.id);
      
      const user = await userRepository.findById(userId);
      if (!user) {
        return error(res, 'User not found', null, 404);
      }
      
      if (user.is_deleted) {
        return error(res, 'User account is deleted', null, 400);
      }
      
      if (!user.qr_code) {
        return error(res, 'User does not have a QR code', null, 400);
      }
      
      if (!user.email) {
        return error(res, 'User does not have an email address registered', null, 400);
      }
      
      if (!emailService.validateEmail(user.email)) {
        return error(res, 'User email is invalid', null, 400);
      }
      
      // Send QR code
      const result = await emailService.sendQRCode({
        email: user.email,
        userName: user.name,
        qrCodeData: user.qr_code
      });
      
      return success(res, 'QR code resent successfully', {
        email: user.email,
        messageId: result.messageId
      });
    } catch (err) {
      return error(res, 'Failed to resend QR code', { detail: err.message }, 500);
    }
  },

  getBirthdaysThisMonth: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;

      const { users, total } = await userRepository.findBirthdaysThisMonth({ page, limit });

      if (!users || users.length === 0) {
        return success(res, 'No birthdays this month', {
          users: [],
          page,
          limit,
          total
        });
      }

      return success(res, 'Birthdays fetched successfully', {
        users,
        page,
        limit,
        total
      });
    } catch (err) {
      return error(res, 'Internal server error', { detail: err.message }, 500);
    }
  }
};
