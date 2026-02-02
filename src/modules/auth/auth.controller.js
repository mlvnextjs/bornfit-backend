import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authRepository } from './auth.repository.js';
import { cleanPrismaError } from '../../utils/apiResponse.js';
import { getClientIp, getUserAgent } from '../../utils/auditLogger.js';
import { logAndRespond } from '../../utils/logAndRespond.js';
import { 
  isIPBlocked, 
  isAccountLocked, 
  recordFailedAttempt, 
  resetFailedAttempts 
} from '../../utils/bruteForceProtection.js';

export const authController = {
  login: async (req, res) => {
    const startTime = Date.now();

    try {
      const { email, password, latitude, longitude } = req.body;
      const clientIP = getClientIp(req);

      // 1. Cek apakah IP diblokir
      const ipBlockStatus = await isIPBlocked(clientIP);
      if (ipBlockStatus.blocked) {
        return await logAndRespond({
          res,
          success: false,
          message: `Your IP has been temporarily blocked due to too many failed login attempts. Please try again in ${ipBlockStatus.remainingTime} minutes.`,
          data: { 
            remainingTime: ipBlockStatus.remainingTime,
            attempts: ipBlockStatus.attempts 
          },
          logParams: {
            action: 'login',
            entity: 'user',
            entity_id: null,
            flag_name: 'login blocked - IP blocked',
            user_name: email,
            user_email: email,
            user_id: null,
            request_body: { email, latitude, longitude },
            ip_address: clientIP,
            user_agent: getUserAgent(req),
            message: `Login attempt from blocked IP: ${clientIP}`,
          },
          statusCode: 429
        });
      }

      // 2. Cek apakah akun dikunci
      const accountLockStatus = await isAccountLocked(email);
      if (accountLockStatus.locked) {
        return await logAndRespond({
          res,
          success: false,
          message: `This account has been temporarily locked due to too many failed login attempts. Please try again in ${accountLockStatus.remainingTime} minutes.`,
          data: { 
            remainingTime: accountLockStatus.remainingTime,
            attempts: accountLockStatus.attempts 
          },
          logParams: {
            action: 'login',
            entity: 'user',
            entity_id: null,
            flag_name: 'login blocked - account locked',
            user_name: email,
            user_email: email,
            user_id: null,
            request_body: { email, latitude, longitude },
            ip_address: clientIP,
            user_agent: getUserAgent(req),
            message: `Login attempt to locked account: ${email}`,
          },
          statusCode: 429
        });
      }

      // Check user by email
      const user = await authRepository.findByEmail(email);
      if (!user) {
        // Catat percobaan gagal
        const attemptInfo = await recordFailedAttempt(email, clientIP);
        
        return await logAndRespond({
          res,
          success: false,
          message: 'User not found',
          data: { 
            remainingAttempts: attemptInfo.remainingAttempts > 0 ? attemptInfo.remainingAttempts : 0
          },
          logParams: {
            action: 'login',
            entity: 'user',
            entity_id: null,
            flag_name: 'login attempt - user not found',
            user_name: email,
            user_email: email,
            user_id: null,
            request_body: { email, latitude, longitude },
            ip_address: clientIP,
            user_agent: getUserAgent(req),
            message: `Login failed: User not found. Attempts: ${attemptInfo.emailAttempts}/${5}`,
          },
          statusCode: 404
        });
      }

      // Only admin, opscan and finance are allowed to login
      if (user.role !== 'admin' && user.role !== 'opscan' && user.role !== 'finance' && user.role !== 'trainer' && user.role != 'instructor' && user.role !== 'member') {
        return await logAndRespond({
          res,
          success: false,
          message: 'Only admin, opscan & finance can login',
          data: null,
          logParams: {
            action: 'login',
            entity: 'user',
            entity_id: String(user.id),
            flag_name: 'login attempt - unauthorized role',
            user_name: user.name,
            user_email: user.email,
            user_id: String(user.id),
            request_body: { email, latitude, longitude },
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: `Login failed: User with role '${user.role}' is not authorized. Only admin, opscan & finance can login`,
          },
          statusCode: 403
        });
      }

      // Verify password
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        // Catat percobaan gagal
        const attemptInfo = await recordFailedAttempt(email, clientIP);
        
        return await logAndRespond({
          res,
          success: false,
          message: 'Incorrect password',
          data: { 
            remainingAttempts: attemptInfo.remainingAttempts > 0 ? attemptInfo.remainingAttempts : 0
          },
          logParams: {
            action: 'login',
            entity: 'user',
            entity_id: String(user.id),
            flag_name: 'login attempt - incorrect password',
            user_name: user.name,
            user_email: user.email,
            user_id: String(user.id),
            request_body: { email, latitude, longitude },
            ip_address: clientIP,
            user_agent: getUserAgent(req),
            message: `Login failed: Incorrect password. Attempts: ${attemptInfo.emailAttempts}/${5}`,
          },
          statusCode: 401
        });
      }

      // Create JWT
      const token = jwt.sign(
        { id: user.id, name: user.name, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '2h' }
      );

      // Update user location if provided
      let updatedUser = user;
      if (latitude && longitude) {
        updatedUser = await authRepository.updateLocation(user.id, latitude, longitude);
      }

      // Reset failed attempts setelah login berhasil
      await resetFailedAttempts(email, clientIP);

      const processingTime = Date.now() - startTime;

      const resp = {
        token,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          latitude: updatedUser.latitude,
          longitude: updatedUser.longitude,
        }
      };
      
      return await logAndRespond({
        res,
        success: true,
        message: 'Login successful',
        data: resp,
        logParams: {
          action: 'login',
          entity: 'user',
          entity_id: String(user.id),
          flag_name: 'successful login',
          user_name: user.name,
          user_email: user.email,
          user_id: String(user.id),
          request_body: { email, latitude, longitude },
          ip_address: clientIP,
          user_agent: getUserAgent(req),
          message: `User ${user.name} logged in successfully in ${processingTime}ms`,
          response_data: resp,
        },
        statusCode: 200
      });
    } catch (err) {
      const processingTime = Date.now() - startTime;
      const clientIP = getClientIp(req);
      const { email } = req.body;
      
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'login',
          entity: 'user',
          entity_id: null,
          flag_name: 'login attempt - exception occurred',
          user_name: email,
          user_email: email,
          user_id: null,
          request_body: { email, latitude, longitude },
          ip_address: clientIP,
          user_agent: getUserAgent(req),
          message: `Login failed after ${processingTime}ms: ${err}`,
          error_stack: err.stack,
        },
        statusCode: 500
      });
    }
  },
};
