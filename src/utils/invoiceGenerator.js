import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Format currency to IDR
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format date to Indonesian format (DD MMM YYYY)
 */
function formatDate(date) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = new Date(date);
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Generate Invoice PDF (sesuai template BORN FIT)
 */
export async function generateInvoicePDF(transaction, user, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        bufferPages: true
      });
      const stream = fs.createWriteStream(outputPath);

      doc.pipe(stream);

      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const margin = 50;
      const contentWidth = pageWidth - (margin * 2);

      // Path Logo
      const logoPath = path.join(__dirname, '../../../bornfit_frontend_v3/public/logo.png');
      const logoWidth = 500;
      const logoHeight = 300;

      // ============ 1. WATERMARK (Background) ============
      if (fs.existsSync(logoPath)) {
        doc.save();
        doc.opacity(0.2); // Transparansi watermark
        doc.image(logoPath, { 
            width: 500,
            align: 'center', // Library akan menempatkannya di tengah lebar kertas
            valign: 'center' // Library akan menempatkannya di tengah tinggi kertas
        });
        doc.restore();
      }

      // ============ 2. HEADER SECTION (3 KOLOM) ============
      const headerY = margin;
      
      // --- KOLOM KIRI: LOGO ---
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, 30, 15, { width: 110 }); // Sesuaikan lebar logo
      }

      // --- KOLOM TENGAH: INFO PERUSAHAAN ---
      // Posisi X disesuaikan agar tidak menabrak logo (misal mulai di 150)
      const companyInfoX = 150; 
      
      doc
        .fontSize(14)
        .font('Helvetica-Bold')
        .fillColor('#000000')
        .text('BORN FIT', companyInfoX, headerY)
        
      doc
        .fontSize(9)
        .font('Helvetica')
        .text('Jl. Budi Kemuliaan Raya no.2, Jakarta', companyInfoX, headerY + 20)
        .text('Pusat', companyInfoX, headerY + 32);

      // --- KOLOM KANAN: TRANSACTION DETAILS ---
      // Posisi X untuk label dan value
      const transLabelX = 350; 
      const transValueX = 450;
      let transY = headerY;

      const drawHeaderInfo = (label, value) => {
        doc
          .fontSize(9)
          .font('Helvetica')
          .text(label, transLabelX, transY)
          .text(':', transValueX - 10, transY)
          .text(value, transValueX, transY);
        transY += 15;
      };

      drawHeaderInfo('Transaction Date', formatDate(transaction.transaction_date));
      drawHeaderInfo('Invoice No', transaction.invoice_number);
      drawHeaderInfo('Member ID', user.id || '-');
      drawHeaderInfo('Name', user.name || '-');

      // Tentukan posisi Y setelah header selesai (ambil yang paling bawah antara logo/teks/info)
      let yPos = Math.max(headerY + 60, transY + 10); 

      // Garis Panjang di Bawah Header
      doc
        .moveTo(margin, yPos)
        .lineTo(pageWidth - margin, yPos)
        .strokeColor('#000000')
        .lineWidth(0.5)
        .stroke();
      
      yPos += 20;

      // ============ 3. TABLE HEADER ============
      
      // Header Text
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('Invoice Description', margin, yPos)
        .text('Amount (Rp) / Jumlah (Rp)', margin, yPos, { width: contentWidth, align: 'right' });
      
      yPos += 15;

      // Garis Tebal di Bawah Header Tabel
      doc
        .moveTo(margin, yPos)
        .lineTo(pageWidth - margin, yPos)
        .lineWidth(1)
        .stroke();
      
      yPos += 15;

      // ============ 4. TABLE CONTENT ============
      
      const itemStartX = yPos;
      
      // Item Name
      doc
        .fontSize(10)
        .font('Helvetica-Bold') // Biasanya item utama agak tebal
        .text(transaction.item_name, margin, itemStartX);
      
      // Amount (Sejajar dengan Item Name)
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .text(formatCurrency(transaction.unit_price), margin, itemStartX, { width: contentWidth, align: 'right' });
      
      let currentItemY = itemStartX + 15;

      // Item Description (jika ada)
      if (transaction.item_description) {
        doc
          .fontSize(9)
          .font('Helvetica') // Regular font untuk deskripsi
          .fillColor('#000000')
          .text(transaction.item_description, margin, currentItemY);
        currentItemY += 15;
      }

      yPos = currentItemY + 10; // Spasi sebelum bagian berikutnya

      // Discount (Jika ada)
      if (transaction.discount_amount > 0) {
         doc
           .fontSize(10)
           .font('Helvetica')
           .text('DISCOUNT', margin, yPos, { width: contentWidth - 150, align: 'right' }) // Label agak ke kanan
           .text(formatCurrency(transaction.discount_amount), margin, yPos, { width: contentWidth, align: 'right' });
         
         yPos += 20;
      }

      // Pajak (Tax)
      /*if (transaction.tax_amount > 0) {
         doc
           .fontSize(10)
           .font('Helvetica')
           .text(`PAJAK (${transaction.tax_percent}%)`, margin, yPos, { width: contentWidth - 150, align: 'right' })
           .text(formatCurrency(transaction.tax_amount), margin, yPos, { width: contentWidth, align: 'right' });
         
         yPos += 20;
      }*/

      // ============ 5. TOTAL & LINE ============
      
      // Garis Total (Hanya di Kanan)
      // Mulai garis kira-kira di bawah label "DISCOUNT" atau sejajar kolom Amount
      const lineLength = 250; 
      const lineStartX = pageWidth - margin - lineLength;
      
      doc
        .moveTo(lineStartX, yPos)
        .lineTo(pageWidth - margin, yPos)
        .lineWidth(1)
        .stroke();
      
      yPos += 10;

      // Grand Total
      doc
        .fontSize(10)
        .font('Helvetica-Bold')
        .text('GRAND TOTAL', margin, yPos, { width: contentWidth - 150, align: 'right' }) // Label sejajar DISCOUNT
        .text(formatCurrency(transaction.total_amount), margin, yPos, { width: contentWidth, align: 'right' });

      yPos += 60; // Jarak ke tanda tangan

      // ============ 6. SIGNATURES ============
      
      // Cek halaman baru
      if (yPos > pageHeight - 150) {
        doc.addPage();
        yPos = margin;
      }

      // Tentukan jumlah kolom berdasarkan ada tidaknya PT/Instructor
      // transaction_type: 'membership', 'pt_session', 'class_purchase'
      // - membership tanpa PT: 3 kolom (Member, CS, CM)
      // - pt_session: 4 kolom (Member, FC/PT, CS, CM)
      // - class_purchase: 4 kolom (Member, Instructor, CS, CM)
      const hasPTorInstructor = transaction.pt_name ? true : false;
      const numCols = hasPTorInstructor ? 4 : 3;
      const colWidth = contentWidth / numCols;
      const ySigLine = yPos + 50; // Posisi garis tanda tangan
      const yName = ySigLine + 10; // Posisi nama

      // Header Kolom
      doc.fontSize(9).font('Helvetica-Bold');

      if (numCols === 4) {
        // 4 Kolom: Member, FC/PT (atau Instructor), Customer Service, CM/Acknowledge
        doc.text('Member', margin, yPos, { width: colWidth, align: 'center' });
        
        // Label berdasarkan tipe transaksi
        const fcLabel = transaction.transaction_type === 'class_purchase' ? 'Instructor' : 'FC / PT';
        doc.text(fcLabel, margin + colWidth, yPos, { width: colWidth, align: 'center' });
        
        doc.text('Customer Service', margin + (colWidth * 2), yPos, { width: colWidth, align: 'center' });
        doc.text('CM / Acknowledge', margin + (colWidth * 3), yPos, { width: colWidth, align: 'center' });
      } else {
        // 3 Kolom: Member, Customer Service, CM/Acknowledge
        doc.text('Member', margin, yPos, { width: colWidth, align: 'center' });
        doc.text('Customer Service', margin + colWidth, yPos, { width: colWidth, align: 'center' });
        doc.text('CM / Acknowledge', margin + (colWidth * 2), yPos, { width: colWidth, align: 'center' });
      }

      // Garis Tanda Tangan
      doc.lineWidth(1);
      const linePadding = 10;

      const drawSigLine = (colIndex) => {
        const startX = margin + (colWidth * colIndex) + linePadding;
        const endX = margin + (colWidth * (colIndex + 1)) - linePadding;
        doc.moveTo(startX, ySigLine).lineTo(endX, ySigLine).stroke();
      };

      // Draw lines berdasarkan jumlah kolom
      for (let i = 0; i < numCols; i++) {
        drawSigLine(i);
      }

      // Nama di Bawah Garis
      doc.fontSize(8).font('Helvetica');
      
      const drawSigName = (text, colIndex) => {
        doc.text(`( ${text} )`, margin + (colWidth * colIndex), yName, { width: colWidth, align: 'center' });
      };

      if (numCols === 4) {
        // 4 Kolom
        drawSigName(user.name || '_______________', 0);
        drawSigName(transaction.pt_name || '_______________', 1);
        drawSigName(transaction.processed_by_name || 'ADMIN', 2);
        drawSigName('HAFIZH SUHADA', 3);
      } else {
        // 3 Kolom
        drawSigName(user.name || '_______________', 0);
        drawSigName(transaction.processed_by_name || 'ADMIN', 1);
        drawSigName('HAFIZH SUHADA', 2);
      }

      // ============ 7. FOOTER ============
      const footerY = pageHeight - 80;
      
      // Logo Powered By (Optional, jika ada gambar lain)
      // doc.image(poweredByPath, ...) 

      doc
        .fontSize(8)
        .font('Helvetica-Oblique')
        .fillColor('#666666')
        .text('Terima kasih atas kepercayaan Anda kepada BORN FIT', margin, footerY, { width: contentWidth, align: 'center' });
      
      doc
        .fontSize(7)
        .font('Helvetica')
        .text('Invoice ini dicetak secara otomatis dan sah.', margin, footerY + 15, { width: contentWidth, align: 'center' });

      doc.end();

      stream.on('finish', () => resolve(outputPath));
      stream.on('error', (err) => reject(err));

    } catch (error) {
      reject(error);
    }
  });
}