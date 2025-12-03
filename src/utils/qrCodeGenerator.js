import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const qrCodeGenerator = {
  /**
   * Generate QR code as PNG with logo
   * @param {string} data - Data to encode (user UUID)
   * @param {string} outputPath - Path to save PNG file
   * @returns {Promise<string>} - Path to generated PNG file
   */
  async generateQRCodePNG(data, outputPath) {
    try {
      // Generate QR code as buffer
      const qrBuffer = await QRCode.toBuffer(data, {
        errorCorrectionLevel: 'H',
        type: 'png',
        width: 600,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      // Load logo from frontend public folder
      const logoPath = path.join(__dirname, '../../../bornfit_frontend_v3/public/logo.svg');
      
      let finalImage;
      
      if (fs.existsSync(logoPath)) {
        // Convert SVG logo to PNG
        const logoBuffer = await sharp(logoPath)
          .resize(120, 120)
          .png()
          .toBuffer();

        // Overlay logo on QR code
        finalImage = await sharp(qrBuffer)
          .composite([{
            input: logoBuffer,
            gravity: 'center'
          }])
          .png()
          .toBuffer();
      } else {
        // If logo not found, use QR code without logo
        finalImage = qrBuffer;
      }

      // Save to file
      await sharp(finalImage).toFile(outputPath);
      
      return outputPath;
    } catch (error) {
      console.error('Error generating QR code PNG:', error);
      throw error;
    }
  },

  /**
   * Generate QR code as PDF with logo and branding
   * @param {string} data - Data to encode (user UUID)
   * @param {string} userName - User name for display
   * @param {string} outputPath - Path to save PDF file
   * @returns {Promise<string>} - Path to generated PDF file
   */
  async generateQRCodePDF(data, userName, outputPath) {
    try {
      // Generate QR code as data URL
      const qrDataURL = await QRCode.toDataURL(data, {
        errorCorrectionLevel: 'H',
        type: 'image/png',
        width: 400,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      // Convert data URL to buffer
      const qrBuffer = Buffer.from(qrDataURL.split(',')[1], 'base64');

      // Create PDF
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50
      });

      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      // Add header with branding
      doc.fillColor('#ECC121')
         .fontSize(32)
         .font('Helvetica-Bold')
         .text('BORNFIT GYM', { align: 'center' });

      doc.moveDown(0.5);
      
      doc.fillColor('#333333')
         .fontSize(16)
         .font('Helvetica')
         .text('Member Access QR Code', { align: 'center' });

      doc.moveDown(2);

      // Add user name
      doc.fillColor('#000000')
         .fontSize(20)
         .font('Helvetica-Bold')
         .text(userName, { align: 'center' });

      doc.moveDown(1);

      // Load logo if exists
      const logoPath = path.join(__dirname, '../../../bornfit_frontend_v3/public/logo.svg');
      let qrWithLogo = qrBuffer;

      if (fs.existsSync(logoPath)) {
        try {
          const logoBuffer = await sharp(logoPath)
            .resize(80, 80)
            .png()
            .toBuffer();

          qrWithLogo = await sharp(qrBuffer)
            .composite([{
              input: logoBuffer,
              gravity: 'center'
            }])
            .png()
            .toBuffer();
        } catch (err) {
          console.warn('Could not add logo to QR code in PDF:', err.message);
        }
      }

      // Add QR code to PDF (centered)
      const qrSize = 350;
      const pageWidth = doc.page.width;
      const qrX = (pageWidth - qrSize) / 2;
      
      doc.image(qrWithLogo, qrX, doc.y, {
        width: qrSize,
        height: qrSize
      });

      doc.moveDown(15);

      // Add instructions
      doc.fillColor('#666666')
         .fontSize(12)
         .font('Helvetica')
         .text('Scan this QR code at the gym entrance to check in', { align: 'center' });

      doc.moveDown(0.5);
      
      doc.fontSize(10)
         .text('Keep this QR code secure and do not share with others', { align: 'center' });

      doc.moveDown(2);

      // Add footer
      doc.fillColor('#999999')
         .fontSize(9)
         .text(`Member ID: ${data}`, { align: 'center' });

      doc.moveDown(0.5);

      doc.fontSize(8)
         .text(`Generated on ${new Date().toLocaleDateString('id-ID')}`, { align: 'center' });

      // Finalize PDF
      doc.end();

      return new Promise((resolve, reject) => {
        stream.on('finish', () => resolve(outputPath));
        stream.on('error', reject);
      });
    } catch (error) {
      console.error('Error generating QR code PDF:', error);
      throw error;
    }
  }
};
