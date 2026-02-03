import bcrypt from 'bcryptjs';
import { userRepository } from './user.repository.js';
import { membershipRepository } from '../membership/membership.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';
import crypto from 'crypto';
import { emailService } from '../../utils/emailService.js';
import { logAudit, getClientIp, getUserAgent, logError, logSuccess } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';

export const userController = {
  getAll: async (req, res) => {
    try {
      const { search, membership, role, exclude_role, page = 1, limit = 10 } = req.query;
      
      const where = {
        is_deleted: false,
      };
      
      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } }
        ];
      }
      
      if (role) {
        // Support multiple roles separated by comma (e.g., role=instructor,trainer)
        const roles = role.split(',').map(r => r.trim());
        if (roles.length > 1) {
          where.role = { in: roles };
        } else {
          where.role = role;
        }
      }
      
      if (exclude_role) {
        const list = Array.isArray(exclude_role)
          ? exclude_role
          : [exclude_role];
        where.NOT = {
          role: { in: list }
        };
      }
      
      // Fetch users dengan combined filters
      const users = await userRepository.findByFilter(where);
      
      // Ambil data membership untuk setiap user
      const now = new Date();
      let usersWithMembership = await Promise.all(users.map(async (user) => {
        const membershipDataArr = await membershipRepository.findAll();
        const userMemberships = membershipDataArr.filter(m => m.user_id === user.id);
        
        // Ambil membership terbaru
        let membershipData = userMemberships.length > 0 ? userMemberships[0] : null;
        
        if (membershipData) {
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
      const responseBody = {
        page: parseInt(page),
        limit: parseInt(limit),
        total: usersWithMembership.length,
        users: paginatedUsers
      };
      return await logAndRespond({
        res,
        success: true,
        message: 'Users fetched successfully',
        data: responseBody,
        logParams: {
          action: 'fetch',
          entity: 'user',
          entity_id: null,
          flag_name: 'fetched all users',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched ${paginatedUsers.length} users, page ${page}, limit ${limit} successfully`,
          response_data: responseBody,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Internal server error',
        data: { detail: err.message },
        logParams: {
          action: 'fetch',
          entity: 'user',
          entity_id: null,
          flag_name: 'fetch all users failed',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch users: ${err}`,
        },
        statusCode: 500
      });
    }
  },
  getById: async (req, res) => {
    try {
      const user = await userRepository.findById(Number(req.params.id));
      if (!user) return await logAndRespond({
        res,
        success: false,
        message: 'User not found',
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'user',
          entity_id: req.params.id,
          flag_name: 'fetch user by id failed - not found',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `User with id ${req.params.id} not found`,
        },
        statusCode: 404
      });
      // Ambil data membership user
      // ...existing code...
      const now = new Date();
      const membershipDataArr = await membershipRepository.findAll();
      const userMemberships = membershipDataArr.filter(m => m.user_id === user.id);
      let membershipData = userMemberships.length > 0 ? userMemberships[0] : null;
      if (membershipData) {
        user.membership = membershipData;
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'User fetched successfully',
        data: user,
        logParams: {
          action: 'fetch',
          entity: 'user',
          entity_id: user.id,
          flag_name: 'fetched user by id',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Fetched user ${user.name} (ID: ${user.id}) successfully`,
          response_data: user,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Internal server error',
        data: { detail: err.message },
        logParams: {
          action: 'fetch',
          entity: 'user',
          entity_id: req.params.id,
          flag_name: 'fetch user by id failed',
          user_name: req.user?.name || 'anonymous',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.params,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch user by ID: ${err}`,
        },
        statusCode: 500
      });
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

      let logRequestBody = { ...data, password: '[REDACTED]' };
      
      // Validasi email unik (hanya jika email diisi)
      if (data.email && data.email.trim() !== '') {
        const existingEmail = await userRepository.findByEmail(data.email);
        if (existingEmail) {
          return await logAndRespond({
            res,
            success: false,
            message: 'Email is already registered',
            data: null,
            logParams: {
              action: 'insert',
              entity: 'user',
              entity_id: null,
              flag_name: `create user failed - email exists: ${data.email}`,
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: logRequestBody,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `Failed to create user - email already registered: ${data.email}`,
            },
            statusCode: 409
          });
        }
      } else {
        // Set null jika email kosong
        data.email = null;
      }

      logRequestBody = { ...data, password: '[REDACTED]' };
      
      // Validasi phone unik (hanya jika phone diisi)
      if (data.phone && data.phone.trim() !== '') {
        const existingPhone = await userRepository.findByPhone(data.phone);
        if (existingPhone) {
          return await logAndRespond({
            res,
            success: false,
            message: 'Phone is already registered',
            data: null,
            logParams: {
              action: 'insert',
              entity: 'user',
              entity_id: null,
              flag_name: `create user failed - phone exists: ${data.phone}`,
              user_name: req.user?.name || 'system',
              user_email: req.user?.email || null,
              user_id: auth_user_id,
              request_body: logRequestBody,
              ip_address: getClientIp(req),
              user_agent: getUserAgent(req),
              message: `Failed to create user - phone already registered: ${data.phone}`,
            },
            statusCode: 409
          });
        }
      } else {
        // Set null jika phone kosong
        data.phone = null;
      }
      
      const newUser = await userRepository.create(data);
      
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
      
      return await logAndRespond({
        res,
        success: true,
        message: 'User created successfully',
        data: newUser,
        logParams: {
          action: 'insert',
          entity: 'user',
          entity_id: newUser.id,
          flag_name: `create user: ${newUser.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: logRequestBody,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `User ${newUser.name} (ID: ${newUser.id}) created successfully`,
          response_data: newUser,
        },
        statusCode: 201
      });
    } catch (err) {
      const logRequestBody = { ...req.body, password: '[REDACTED]' };
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'insert',
          entity: 'user',
          entity_id: null,
          flag_name: 'create user failed - exception occurred',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: logRequestBody,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to create user: ${err}`,
        },
        statusCode: 500
      });
    }
  },
  update: async (req, res) => {
    try {
      const id = Number(req.params.id);
      let logRequestBody = { ...req.body, password: req.body.password ? '[REDACTED]' : undefined };
      
      const existing = await userRepository.findById(id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: null,
          logParams: {
            action: 'update',
            entity: 'user',
            entity_id: id,
            flag_name: `update user failed - user not found`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: logRequestBody,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `User not found with ID ${id}`,
          },
          statusCode: 404
        });
      }
      // Validasi email unik (hanya jika email diisi dan berbeda)
      if (req.body.email && req.body.email.trim() !== '') {
        if (req.body.email !== existing.email) {
          const userWithEmail = await userRepository.findByEmail(req.body.email);
          if (userWithEmail && userWithEmail.id !== existing.id) {
            return await logAndRespond({
              res,
              success: false,
              message: 'Email is already registered to another user',
              data: null,
              logParams: {
                action: 'update',
                entity: 'user',
                entity_id: id,
                flag_name: `update user failed - email already registered: ${req.body.email}`,
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: req.user?.id ? String(req.user?.id) : null,
                request_body: logRequestBody,
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: `Email is already registered to another user: ${req.body.email}`,
              },
              statusCode: 409
            });
          }
        }
      } else {
        // Set null jika email kosong
        req.body.email = null;
      }

      logRequestBody = { ...req.body, password: req.body.password ? '[REDACTED]' : undefined };
      
      // Validasi phone unik (hanya jika phone diisi dan berbeda)
      if (req.body.phone && req.body.phone.trim() !== '') {
        if (req.body.phone !== existing.phone) {
          const userWithPhone = await userRepository.findByPhone(req.body.phone);
          if (userWithPhone && userWithPhone.id !== existing.id) {
            return await logAndRespond({
              res,
              success: false,
              message: 'Phone is already registered to another user',
              data: null,
              logParams: {
                action: 'update',
                entity: 'user',
                entity_id: id,
                flag_name: `update user failed - phone already registered: ${req.body.phone}`,
                user_name: req.user?.name || 'system',
                user_email: req.user?.email || null,
                user_id: req.user?.id ? String(req.user?.id) : null,
                request_body: logRequestBody,
                ip_address: getClientIp(req),
                user_agent: getUserAgent(req),
                message: `Phone is already registered to another user: ${req.body.phone}`,
              },
              statusCode: 409
            });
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
      const changes = {
        before: existing,
        after: updated,
      };
      
      return await logAndRespond({
        res,
        success: true,
        message: 'User updated successfully',
        data: updated,
        logParams: {
          action: 'update',
          entity: 'user',
          entity_id: id,
          flag_name: `update user: ${updated.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: auth_user_id,
          request_body: logRequestBody,
          changes,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `User ${updated.name} (ID: ${id}) updated successfully`,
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
          entity: 'user',
          entity_id: req.params.id,
          flag_name: `update user failed - exception occurred`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { ...req.body, password: req.body.password ? '[REDACTED]' : undefined },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to update user ID ${req.params.id}: ${err}`,
        },
        statusCode: 500
      });
    }
  },
  delete: async (req, res) => {
    const id = Number(req.params.id);
    try {
      const existing = await userRepository.findById(id);
      if (!existing) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: null,
          logParams: {
            action: 'delete',
            entity: 'user',
            entity_id: id,
            flag_name: `delete user failed - not found`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { id },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Failed to delete user - user not found with ID: ${id}`,
          },
          statusCode: 404
        });
      }
      // Soft delete: set is_deleted = true
      await userRepository.update(id, { is_deleted: true });
      
      return await logAndRespond({
        res,
        success: true,
        message: 'User deleted (soft delete)',
        data: null,
        logParams: {
          action: 'delete',
          entity: 'user',
          entity_id: id,
          flag_name: `delete user: ${existing.name}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id, is_deleted: true },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `User ${existing.name} (ID: ${id}) soft deleted successfully`,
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
          entity: 'user',
          entity_id: id,
          flag_name: `delete user failed - exception occurred`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { id },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to delete user ID ${id}: ${err}`,
        },
        statusCode: 500
      });
    }
  },

  // QR Code Email Functions
  verifyEmail: async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email || !emailService.validateEmail(email)) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Valid email address is required',
          data: null,
          logParams: {
            action: 'verify',
            entity: 'email',
            entity_id: null,
            flag_name: `email verification failed - invalid email: ${email}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Email verification failed - invalid email address: ${email}`,
          },
          statusCode: 400
        });
      }
      
      const isValid = await emailService.verifyEmail(email);
      const verificationResult = { email, isValid, message: isValid ? 'Email is valid' : 'Email verification failed' };

      return await logAndRespond({
        res,
        success: true,
        message: 'Email verification completed',
        data: verificationResult,
        logParams: {
          action: 'verify',
          entity: 'email',
          entity_id: null,
          flag_name: `email verification: ${email}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { email },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Email verification for ${email} completed - valid: ${isValid}`,
          response_data: verificationResult,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Email verification failed. Please check the email address.',
        data: { detail: err.message },
        logParams: {
          action: 'verify',
          entity: 'email',
          entity_id: null,
          flag_name: `email verification failed - exception occurred`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { email: req.body?.email },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Email verification failed: ${err}`,
        },
        statusCode: 400
      });
    }
  },

  sendQRCodeToEmail: async (req, res) => {
    try {
      const userId = Number(req.params.id);
      const { email } = req.body;
      
      if (!email || !emailService.validateEmail(email)) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Valid email address is required',
          data: null,
          logParams: {
            action: 'send',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `send QR code failed - invalid email: ${email}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId, email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Send QR code failed - invalid email address: ${email}`,
          },
          statusCode: 400
        });
      }
      
      const user = await userRepository.findById(userId);
      if (!user) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: null,
          logParams: {
            action: 'send',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `send QR code failed - user not found ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId, email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Send QR code failed - user not found with ID: ${userId}`,
          },
          statusCode: 404
        });
      }
      
      if (user.is_deleted) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User account is deleted',
          data: null,
          logParams: {
            action: 'send',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `send QR code failed - user account deleted ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId, email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Send QR code failed - user account is deleted with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      if (!user.qr_code) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User does not have a QR code',
          data: null,
          logParams: {
            action: 'send',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `send QR code failed - user does not have a QR code ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId, email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Send QR code failed - user does not have a QR code with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      // Verify email before sending
      const isValid = await emailService.verifyEmail(email);
      if (!isValid) {
        return await logAndRespond({
          res,
          success: false,
          message: 'Email verification failed. Please check the email address.',
          data: null,
          logParams: {
            action: 'send',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `send QR code failed - email verification failed: ${email}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId, email },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Send QR code failed - email verification failed for address: ${email}`,
          },
          statusCode: 400
        });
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

      const responseData = { email, messageId: result.messageId };

      return await logAndRespond({
        res,
        success: true,
        message: 'QR code sent successfully to email',
        data: responseData,
        logParams: {
          action: 'send',
          entity: 'qr_code',
          entity_id: String(userId),
          flag_name: `send QR code success - user ID: ${userId}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { userId, email },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Send QR code success for user with ID: ${userId}`,
          response_data: responseData,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Failed to send QR code',
        data: { detail: err.message },
        logParams: {
          action: 'send',
          entity: 'qr_code',
          entity_id: userId ? String(userId) : null,
          flag_name: `send QR code failed - error occurred for user ID: ${userId}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Send QR code failed - error occurred for user with ID: ${userId}. Error: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  resendQRCode: async (req, res) => {
    try {
      const userId = Number(req.params.id);
      
      const user = await userRepository.findById(userId);
      if (!user) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: null,
          logParams: {
            action: 'resend',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `resend QR code failed - user not found ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Resend QR code failed - user not found with ID: ${userId}`,
          },
          statusCode: 404
        });
      }
      
      if (user.is_deleted) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User account is deleted',
          data: null,
          logParams: {
            action: 'resend',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `resend QR code failed - user account deleted ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Resend QR code failed - user account is deleted with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      if (!user.qr_code) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User does not have a QR code',
          data: null,
          logParams: {
            action: 'resend',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `resend QR code failed - user does not have a QR code ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Resend QR code failed - user does not have a QR code with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      if (!user.email) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User does not have an email address registered',
          data: null,
          logParams: {
            action: 'resend',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `resend QR code failed - user does not have an email address ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Resend QR code failed - user does not have an email address with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      if (!emailService.validateEmail(user.email)) {
        return await logAndRespond({
          res,
          success: false,
          message: 'User email is invalid',
          data: null,
          logParams: {
            action: 'resend',
            entity: 'qr_code',
            entity_id: String(userId),
            flag_name: `resend QR code failed - user email is invalid ID: ${userId}`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { userId },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Resend QR code failed - user email is invalid with ID: ${userId}`,
          },
          statusCode: 400
        });
      }
      
      // Send QR code
      const result = await emailService.sendQRCode({
        email: user.email,
        userName: user.name,
        qrCodeData: user.qr_code
      });
      const responseData = { email: user.email, messageId: result.messageId };

      return await logAndRespond({
        res,
        success: true,
        message: 'QR code resent successfully',
        data: responseData,
        logParams: {
          action: 'resend',
          entity: 'qr_code',
          entity_id: String(userId),
          flag_name: `resend QR code successful - user ID: ${userId}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { userId },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Resend QR code successful for user with ID: ${userId}`,
          response_data: responseData,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Failed to resend QR code',
        data: { detail: err.message },
        logParams: {
          action: 'resend',
          entity: 'qr_code',
          entity_id: userId ? String(userId) : null,
          flag_name: `resend QR code failed - error occurred ID: ${userId}`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.body,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Resend QR code failed - error occurred with ID: ${userId}`,
        },
        statusCode: 500
      });
    }
  },

  getBirthdaysThisMonth: async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;

      const { users, total } = await userRepository.findBirthdaysThisMonth({ page, limit });

      if (!users || users.length === 0) {
        return await logAndRespond({
          res,
          success: true,
          message: 'No birthdays this month',
          data: { users: [], page, limit, total },
          logParams: {
            action: 'fetch',
            entity: 'birthdays',
            entity_id: null,
            flag_name: `no birthdays this month`,
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: { page, limit },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `No birthdays found for this month`,
            response_data: { users: [], page, limit, total },
          },
          statusCode: 200
        });
      }

      return await logAndRespond({
        res,
        success: true,
        message: 'Birthdays fetched successfully',
        data: { users, page, limit, total },
        logParams: {
          action: 'fetch',
          entity: 'birthdays',
          entity_id: null,
          flag_name: `birthdays fetched successfully`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page, limit },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Birthdays fetched successfully`,
          response_data: { users, page, limit, total },
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: 'Internal server error',
        data: { detail: err.message },
        logParams: {
          action: 'fetch',
          entity: 'birthdays',
          entity_id: null,
          flag_name: `error fetching birthdays`,
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: { page: req.query.page, limit: req.query.limit },
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Error occurred while fetching birthdays`,
        },
        statusCode: 500
      });
    }
  }
};
