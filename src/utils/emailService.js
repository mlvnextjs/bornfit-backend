import nodemailer from 'nodemailer';
import { qrCodeGenerator } from './qrCodeGenerator.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create uploads directory for QR codes if not exists
const uploadsDir = path.join(__dirname, '../../uploads/qrcodes');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Email transporter configuration
const createTransporter = () => {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    //secure: false, // true for 465, false for other ports
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD
    }
  });
};

export const emailService = {
  /**
   * Validate email address format
   * @param {string} email - Email to validate
   * @returns {boolean}
   */
  validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  /**
   * Verify email can receive messages (basic check)
   * @param {string} email - Email to verify
   * @returns {Promise<boolean>}
   */
  async verifyEmail(email) {
    if (!this.validateEmail(email)) {
      return false;
    }

    // Additional verification can be added here
    // For now, just check format
    return true;
  },

  /**
   * Send QR code via email
   * @param {Object} params
   * @param {string} params.email - Recipient email
   * @param {string} params.userName - User name
   * @param {string} params.qrCodeData - QR code data (UUID)
   * @returns {Promise<Object>} - Result with success status and message
   */
  async sendQRCode({ email, userName, qrCodeData }) {
    try {
      // Validate email first
      if (!this.validateEmail(email)) {
        throw new Error('Invalid email format');
      }

      // Verify email
      const isValid = await this.verifyEmail(email);
      if (!isValid) {
        throw new Error('Email verification failed');
      }

      // Generate QR codes
      const timestamp = Date.now();
      const pngPath = path.join(uploadsDir, `qr_${qrCodeData}_${timestamp}.png`);
      const pdfPath = path.join(uploadsDir, `qr_${qrCodeData}_${timestamp}.pdf`);

      await qrCodeGenerator.generateQRCodePNG(qrCodeData, pngPath);
      await qrCodeGenerator.generateQRCodePDF(qrCodeData, userName, pdfPath);

      // Create email transporter
      const transporter = createTransporter();

      // Send email with attachments
      const info = await transporter.sendMail({
        from: `"${process.env.EMAIL_FROM_NAME || 'BornFit Gym'}" <${process.env.SMTP_USER}>`,
        to: email,
        subject: 'Your BornFit Gym Access QR Code',
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body {
                font-family: Arial, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
              }
              .header {
                background: linear-gradient(135deg, #ECC121 0%, #F5D547 100%);
                padding: 30px;
                text-align: center;
                border-radius: 10px 10px 0 0;
              }
              .header h1 {
                color: #000;
                margin: 0;
                font-size: 28px;
              }
              .content {
                background: #fff;
                padding: 30px;
                border: 1px solid #e0e0e0;
                border-top: none;
              }
              .greeting {
                font-size: 18px;
                color: #000;
                margin-bottom: 20px;
              }
              .qr-section {
                background: #f9f9f9;
                padding: 20px;
                border-radius: 8px;
                text-align: center;
                margin: 20px 0;
              }
              .qr-section img {
                max-width: 300px;
                height: auto;
                border: 2px solid #ECC121;
                border-radius: 8px;
                padding: 10px;
                background: white;
              }
              .instructions {
                background: #FFF9E6;
                border-left: 4px solid #ECC121;
                padding: 15px;
                margin: 20px 0;
              }
              .instructions h3 {
                margin-top: 0;
                color: #D4A017;
              }
              .footer {
                background: #f5f5f5;
                padding: 20px;
                text-align: center;
                font-size: 12px;
                color: #666;
                border-radius: 0 0 10px 10px;
              }
              .button {
                display: inline-block;
                padding: 12px 30px;
                background: #ECC121;
                color: #000;
                text-decoration: none;
                border-radius: 5px;
                font-weight: bold;
                margin: 10px 0;
              }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>🏋️ BORNFIT GYM</h1>
            </div>
            
            <div class="content">
              <p class="greeting">Hello <strong>${userName}</strong>,</p>
              
              <p>Welcome to BornFit Gym! We're excited to have you as part of our fitness community.</p>
              
              <p>Your personalized gym access QR code is ready! Use this QR code to check in at our gym entrance.</p>
              
              <div class="qr-section">
                <h3>Your QR Code</h3>
                <img src="cid:qrcode" alt="Your QR Code" />
                <p style="color: #666; font-size: 14px; margin-top: 10px;">Member ID: ${qrCodeData}</p>
              </div>
              
              <div class="instructions">
                <h3>📱 How to Use Your QR Code:</h3>
                <ol>
                  <li>Show this QR code at the gym entrance scanner</li>
                  <li>Wait for the green confirmation light</li>
                  <li>You're all set! Enjoy your workout</li>
                </ol>
                <p><strong>Note:</strong> You can also download the PDF and PNG files attached to this email for offline access.</p>
              </div>
              
              <div class="instructions">
                <h3>🔒 Security Tips:</h3>
                <ul>
                  <li>Keep your QR code secure and private</li>
                  <li>Do not share your QR code with others</li>
                  <li>Save this email or attachments for future access</li>
                  <li>Contact us immediately if you suspect unauthorized use</li>
                </ul>
              </div>
              
              <p>If you have any questions or need assistance, please don't hesitate to contact our support team.</p>
              
              <p style="margin-top: 30px;">
                <strong>Stay Strong!</strong><br>
                The BornFit Team
              </p>
            </div>
            
            <div class="footer">
              <p>This is an automated message. Please do not reply to this email.</p>
              <p>© ${new Date().getFullYear()} BornFit Gym. All rights reserved.</p>
            </div>
          </body>
          </html>
        `,
        attachments: [
          {
            filename: `BornFit_QRCode_${userName.replace(/\s+/g, '_')}.png`,
            path: pngPath,
            cid: 'qrcode' // Referenced in HTML img tag
          },
          {
            filename: `BornFit_QRCode_${userName.replace(/\s+/g, '_')}.png`,
            path: pngPath,
            // cid: 'qrcode' // Referenced in HTML img tag
          },
          {
            filename: `BornFit_QRCode_${userName.replace(/\s+/g, '_')}.pdf`,
            path: pdfPath
          }
        ]
      });

      // Clean up generated files after sending
      setTimeout(() => {
        try {
          if (fs.existsSync(pngPath)) fs.unlinkSync(pngPath);
          if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
        } catch (err) {
          console.error('Error cleaning up QR code files:', err);
        }
      }, 5000); // Wait 5 seconds before cleanup

      return {
        success: true,
        message: 'QR code sent successfully',
        messageId: info.messageId,
        email: email
      };
    } catch (error) {
      console.error('Error sending QR code email:', error);
      return {
        success: false,
        message: error.message,
        email: email
      };
    }
  },

  /**
   * Send QR code manually (for users who registered without email)
   * @param {Object} params - Same as sendQRCode
   * @returns {Promise<Object>}
   */
  async sendQRCodeManually(params) {
    return this.sendQRCode(params);
  },

  /**
   * Send Invoice and Agreement (for Membership)
   * @param {Object} params
   * @param {string} params.email - Recipient email
   * @param {string} params.userName - User name
   * @param {string} params.invoicePath - Path to invoice PDF
   * @param {string} params.agreementPath - Path to agreement PDF (optional)
   * @param {string} params.invoiceNumber - Invoice number
   * @param {boolean} params.includeDocx - Include DOCX for admin (optional)
   * @param {boolean} params.isAdminCopy - Is this a copy for admin (optional)
   * @param {string} params.memberName - Member name for admin copy context (optional)
   * @returns {Promise<Object>}
   */
  async sendInvoice({ email, userName, invoicePath, agreementPath, invoiceNumber, includeDocx = false, isAdminCopy = false, memberName = null }) {
    try {
      if (!this.validateEmail(email)) {
        throw new Error('Invalid email format');
      }

      const transporter = createTransporter();

      const attachments = [
        {
          filename: `Invoice_${invoiceNumber.replace(/\//g, '_')}.pdf`,
          path: invoicePath
        }
      ];

      // Add agreement if exists (for membership)
      if (agreementPath && fs.existsSync(agreementPath)) {
        attachments.push({
          filename: `Agreement_${invoiceNumber.replace(/\//g, '_')}.pdf`,
          path: agreementPath
        });
      }

      // Add DOCX for admin
      if (includeDocx) {
        // Note: DOCX generation will be added later if needed
        // For now, admin only gets PDF
      }

      // Generate greeting based on recipient
      const greeting = isAdminCopy 
        ? `<p>Hello <strong>Admin</strong>,</p>
           <p>This is a copy of the invoice sent to member <strong>${memberName || userName}</strong>.</p>`
        : `<p>Hello <strong>${userName}</strong>,</p>
           <p>Thank you for your purchase! Your payment has been successfully processed.</p>`;

      let emailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body {
              font-family: Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background: linear-gradient(135deg, #ECC121 0%, #F5D547 100%);
              padding: 30px;
              text-align: center;
              border-radius: 10px 10px 0 0;
            }
            .header h1 {
              color: #000;
              margin: 0;
              font-size: 28px;
            }
            .content {
              background: #fff;
              padding: 30px;
              border: 1px solid #e0e0e0;
              border-top: none;
            }
            .invoice-box {
              background: #f9f9f9;
              padding: 20px;
              border-radius: 8px;
              margin: 20px 0;
              text-align: center;
            }
            .invoice-box h2 {
              color: #ECC121;
              margin-top: 0;
            }
            .footer {
              background: #f5f5f5;
              padding: 20px;
              text-align: center;
              font-size: 12px;
              color: #666;
              border-radius: 0 0 10px 10px;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>🏋️ BORNFIT GYM</h1>
          </div>
          
          <div class="content">
            ${greeting}
            
            <div class="invoice-box">
              <h2>Invoice #${invoiceNumber}</h2>
              <p>Your invoice and ${agreementPath ? 'membership agreement are' : 'receipt is'} attached to this email.</p>
            </div>
            
            ${isAdminCopy 
              ? '<p><strong>Note:</strong> This is an administrative copy for your records and monitoring purposes.</p>' 
              : '<p><strong>Important:</strong> Please keep this invoice for your records.</p>'}
            
            ${agreementPath && !isAdminCopy ? '<p><strong>Membership Agreement:</strong> Please review the attached agreement carefully. It contains important information about your membership terms and conditions.</p>' : ''}
            
            ${!isAdminCopy ? '<p>If you have any questions about your invoice or need assistance, please contact our customer service team.</p>' : ''}
            
            <p style="margin-top: 30px;">
              ${isAdminCopy 
                ? '<strong>Admin Copy</strong><br>BornFit Gym Management System' 
                : '<strong>Thank you for choosing BornFit Gym!</strong><br>Stay Strong!<br>The BornFit Team'}
            </p>
          </div>
          
          <div class="footer">
            <p>© ${new Date().getFullYear()} BornFit Gym. All rights reserved.</p>
          </div>
        </body>
        </html>
      `;

      const info = await transporter.sendMail({
        from: `"${process.env.EMAIL_FROM_NAME || 'BornFit Gym'}" <${process.env.SMTP_USER}>`,
        to: email,
        subject: `Invoice #${invoiceNumber} - BornFit Gym`,
        html: emailBody,
        attachments: attachments
      });

      return {
        success: true,
        message: 'Invoice sent successfully',
        messageId: info.messageId,
        email: email
      };
    } catch (error) {
      console.error('Error sending invoice email:', error);
      return {
        success: false,
        message: error.message,
        email: email
      };
    }
  }
};
