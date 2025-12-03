import { emailService } from '../../utils/emailService.js';
import { success, error } from '../../utils/apiResponse.js';
import prisma from '../../config/database.js';

export const qrCodeController = {
  /**
   * Send QR code to user's email manually
   */
  async sendQRCodeToEmail(req, res) {
    try {
      const { userId } = req.params;
      const { email } = req.body;

      // Validate email format
      if (!email || !emailService.validateEmail(email)) {
        return error(res, 'Valid email address is required', null, 400);
      }

      // Get user data
      const user = await prisma.user.findUnique({
        where: { id: parseInt(userId) },
        select: {
          id: true,
          name: true,
          email: true,
          qr_code: true,
          is_deleted: true
        }
      });

      if (!user) {
        return error(res, 'User not found', null, 404);
      }

      if (user.is_deleted) {
        return error(res, 'User account is deleted', null, 400);
      }

      if (!user.qr_code) {
        return error(res, 'User does not have a QR code', null, 400);
      }

      // Verify email is valid
      const isEmailValid = await emailService.verifyEmail(email);
      if (!isEmailValid) {
        return error(res, 'Email verification failed. Please check the email address.', null, 400);
      }

      // Send QR code via email
      const result = await emailService.sendQRCode({
        email: email,
        userName: user.name,
        qrCodeData: user.qr_code
      });

      if (result.success) {
        // Update user email if different
        if (user.email !== email) {
          await prisma.user.update({
            where: { id: user.id },
            data: { 
              email: email,
              updated_at: new Date()
            }
          });
        }

        return success(res, 'QR code sent successfully to email', {
          email: email,
          messageId: result.messageId
        });
      } else {
        return error(res, `Failed to send QR code: ${result.message}`, null, 500);
      }
    } catch (err) {
      console.error('Error in sendQRCodeToEmail:', err);
      return error(res, err.message, null, 500);
    }
  },

  /**
   * Resend QR code to registered email
   */
  async resendQRCode(req, res) {
    try {
      const { userId } = req.params;

      // Get user data
      const user = await prisma.user.findUnique({
        where: { id: parseInt(userId) },
        select: {
          id: true,
          name: true,
          email: true,
          qr_code: true,
          is_deleted: true
        }
      });

      if (!user) {
        return error(res, 'User not found', null, 404);
      }

      if (user.is_deleted) {
        return error(res, 'User account is deleted', null, 400);
      }

      if (!user.email) {
        return error(res, 'User does not have an email address registered', null, 400);
      }

      if (!user.qr_code) {
        return error(res, 'User does not have a QR code', null, 400);
      }

      // Verify email is still valid
      const isEmailValid = await emailService.verifyEmail(user.email);
      if (!isEmailValid) {
        return error(res, 'Registered email is not valid. Please update email address.', null, 400);
      }

      // Send QR code via email
      const result = await emailService.sendQRCode({
        email: user.email,
        userName: user.name,
        qrCodeData: user.qr_code
      });

      if (result.success) {
        return success(res, 'QR code resent successfully', {
          email: user.email,
          messageId: result.messageId
        });
      } else {
        return error(res, `Failed to resend QR code: ${result.message}`, null, 500);
      }
    } catch (err) {
      console.error('Error in resendQRCode:', err);
      return error(res, err.message, null, 500);
    }
  },

  /**
   * Verify if email is valid before sending
   */
  async verifyEmail(req, res) {
    try {
      const { email } = req.body;

      if (!email) {
        return error(res, 'Email address is required', null, 400);
      }

      const isValid = await emailService.verifyEmail(email);
      
      return success(res, 'Email verification completed', {
        email: email,
        isValid: isValid,
        message: isValid ? 'Email is valid' : 'Email format is invalid'
      });
    } catch (err) {
      console.error('Error in verifyEmail:', err);
      return error(res, err.message, null, 500);
    }
  }
};
