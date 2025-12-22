import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Format date to Indonesian format
 */
function formatDate(date) {
  return new Date(date).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Format date to short format (DD MMM YYYY)
 */
function formatDateShort(date) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = new Date(date);
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format currency to IDR
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
  }).format(amount);
}

/**
 * Generate Agreement PDF for Membership (sesuai template)
 */
export async function generateAgreementPDF(transaction, membership, membershipPlan, user, outputPath) {
  return new Promise((resolve, reject) => {
    try {
      // --- Helper Functions ---
      const formatCurrency = (amount) => {
        return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(amount || 0);
      };

      const formatDateShort = (dateString) => {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
      };

      // --- Setup Dokumen ---
      const doc = new PDFDocument({ 
        size: 'A4', 
        margin: 30, 
        bufferPages: true,
        autoFirstPage: true
      });

      const stream = fs.createWriteStream(outputPath);
      doc.pipe(stream);

      // Setup Ukuran
      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const margin = 30;
      const contentWidth = pageWidth - (margin * 2);
      
      const fontRegular = 'Helvetica';
      const fontBold = 'Helvetica-Bold';
      const fontOblique = 'Helvetica-Oblique';

      // ============ HEADER SECTION ============
      let yPos = margin;
      let yPosHeaderLeft = margin + 15;
      const headerYStart = yPos;

      // 1. Logo & Info Perusahaan (Kiri Atas)
      const logoPath = path.join(__dirname, '../../../bornfit_frontend_v3/public/logo.png');
      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, margin, yPosHeaderLeft - 15, { width: 70 });
      }

      const headerTextX = margin + 70;
      doc.font(fontBold).fontSize(12).text('BORN FIT', headerTextX, yPosHeaderLeft);
      // doc.fontSize(8).text('LIFECOACH', headerTextX, yPos + 14);
      doc.font(fontRegular).fontSize(8).text('Jl Budi kemuliaan 1 No. 2, Jakarta pusat 10110', headerTextX, yPosHeaderLeft + 15);
      doc.text('0857 8213 5542', headerTextX, yPosHeaderLeft + 25);
      
      // 2. Judul Besar PERJANJIAN KEANGGOTAAN (Kanan Atas)
      doc.font(fontBold).fontSize(16).fillColor('#000000')
         // PERBAIKAN: Meletakkan judul di Y yang sama dengan logo, dan menggunakan area yang jelas di KANAN ATAS
         .text('PERJANJIAN KEANGGOTAAN', pageWidth - 290, headerYStart, { 
             align: 'right', 
             width: 260
         });

      // 3. Info Transaksi (Di bawah Judul, Rata Kanan)
      const infoBoxX = pageWidth - 270; 
      let infoY = headerYStart + 30;
      
      doc.font(fontRegular).fontSize(9);
      
      const printHeaderInfo = (label, value) => {
          doc.text(label, infoBoxX, infoY);
          doc.text(':', infoBoxX + 100, infoY);
          doc.text(value, infoBoxX + 110, infoY);
          infoY += 12;
      };

      printHeaderInfo('No. Perjanjian', membership.id || 'BF0012');
      printHeaderInfo('No. Nota', transaction.invoice_number || 'BF/INV-DRAFT');
      printHeaderInfo('Tanggal Transaksi', formatDateShort(membership.created_at || new Date()));
      
      // Garis Pembatas Header
      yPos = Math.max(headerYStart + 55, infoY + 10);
      doc.moveTo(margin, yPos).lineTo(pageWidth - margin, yPos).stroke();
      
      // PERBAIKAN: Tambah jarak vertikal setelah garis pembatas untuk menghindari tabrakan
      yPos += 18; 

      // ============ DATA ANGGOTA (BOX LENGKAP) ============
      doc.font(fontBold).fontSize(10).text('DATA ANGGOTA', margin, yPos);
      yPos += 5; 

      const boxTop = yPos;
      const boxPadding = 10;
      
      const col1Label = margin + boxPadding;
      const col1Sep = margin + 90;
      const col1Val = margin + 100;
      
      const col2Label = margin + 300; 
      const col2Sep = margin + 370;
      const col2Val = margin + 380;

      let currentY = boxTop + boxPadding + 15;

      doc.font(fontRegular).fontSize(9);

      // Baris 1: ID Member & No HP
      doc.text('ID Member', col1Label, currentY);
      doc.text(':', col1Sep, currentY);
      doc.text(user.id || '-', col1Val, currentY);

      doc.text('Nomor HP', col2Label, currentY);
      doc.text(':', col2Sep, currentY);
      doc.text(user.phone || '-', col2Val, currentY);
      currentY += 15;

      // Baris 2: Nama & No KTP
      doc.text('Nama Lengkap', col1Label, currentY);
      doc.text(':', col1Sep, currentY);
      doc.font(fontBold).text(user.name || '-', col1Val, currentY).font(fontRegular);

      doc.text('No KTP/SIM', col2Label, currentY);
      doc.text(':', col2Sep, currentY);
      doc.text(user.nik_passport || '-', col2Val, currentY);
      currentY += 15;

      // Baris 3: Alamat & Email
      doc.text('Alamat Rumah', col1Label, currentY);
      doc.text(':', col1Sep, currentY);
      const address = user.address || '-';
      const addressOptions = { width: 190 };
      const addressHeight = doc.heightOfString(address, addressOptions);
      doc.text(address, col1Val, currentY, addressOptions);

      doc.text('E-Mail Pribadi', col2Label, currentY);
      doc.text(':', col2Sep, currentY);
      doc.text(user.email || '-', col2Val, currentY);

      currentY += Math.max(15, addressHeight + 5);

      // Baris 4: Gender & Tgl Lahir
      // PERBAIKAN: Memastikan semua label di kolom kiri terisi, agar tidak ada label yang 'hilang'
      doc.text('Tgl Lahir', col1Label, currentY); 
      doc.text(':', col1Sep, currentY);
      doc.text(user.date_of_birth ? formatDateShort(user.date_of_birth) : '-', col1Val, currentY);

      doc.text('Jenis Kelamin', col2Label, currentY); 
      doc.text(':', col2Sep, currentY);
      doc.text(user.gender || '-', col2Val, currentY);

      currentY += 15;

      // Gambar Kotak Data Anggota
      const boxHeight = currentY - boxTop + 5;
      doc.rect(margin, boxTop + 10, contentWidth, boxHeight).stroke();
      
      yPos = boxTop + boxHeight + 20;

      // ============ SECTION: JENIS KEANGGOTAAN (KIRI) & RINCIAN BIAYA (KANAN) ============
      
      const sectionYStart = yPos;
      const leftColX = margin;
      const leftColWidth = 280;
      
      // -- KIRI ATAS: JENIS KEANGGOTAAN --
      doc.font(fontBold).fontSize(10).text('JENIS KEANGGOTAAN', leftColX, sectionYStart);
      let typeY = sectionYStart + 15;
      doc.font(fontRegular).fontSize(9);
      doc.text('Tipe Keanggotaan', leftColX, typeY);
      doc.text(`: ${membershipPlan.name || ''}`, leftColX + 100, typeY);
      typeY += 15;
      doc.text('Masa Keanggotaan', leftColX, typeY);
      doc.text(`: ${membershipPlan.duration_value} ${membershipPlan.duration_unit}`, leftColX + 100, typeY);
      
      let finalTypeY = typeY + 20; 

      // -- KANAN ATAS: RINCIAN BIAYA (Box) --
      const rightBoxX = margin + 300;
      const rightBoxWidth = contentWidth - 300;
      let costY = sectionYStart;
      
      doc.font(fontBold).fontSize(10).text('RINCIAN BIAYA', rightBoxX, costY);
      costY += 5;
      
      const costBoxTop = costY;
      
      doc.font(fontRegular).fontSize(9);
      
      // Helper baris biaya untuk KOLOM KANAN
      const printCostRowRight = (label, amount, isTotal = false) => {
        if(isTotal) doc.font(fontBold);
        doc.text(label, rightBoxX + 5, costY + 15);
        doc.text(`Rp. ${formatCurrency(amount)}`, rightBoxX + 100, costY + 15, { width: rightBoxWidth - 110, align: 'right' });
        doc.font(fontRegular);
        costY += 15;
      };

      // Hitung pajak dan total
      // const price = parseFloat(membershipPlan.price) || 0;
      // const discount = parseFloat(membership.discount_amount) || 0;
      // const subtotal = price - discount;
      
      // // Hitung pajak 11% (sama dengan invoice)
      // const taxPercent = 11;
      // const taxAmount = subtotal * (taxPercent / 100);
      // const total = subtotal + taxAmount;

      // Hitung pajak dan total (dengan metode mundur dari harga termasuk pajak)
      /*const taxPercent = 11;
      const priceIncludeTax = parseFloat(membershipPlan.price) || 0;
      const discount = parseFloat(membership.discount_amount) || 0;
      const priceBeforeTax = priceIncludeTax / (1 + taxPercent / 100);
      const subtotal = priceBeforeTax - discount;
      const taxAmount = subtotal * (taxPercent / 100);
      const total = subtotal + taxAmount;*/

      // Hitung total langsung - potongan harga
      const price = parseFloat(membershipPlan.price) || 0;
      const discount = parseFloat(membership.discount_amount) || 0;
      const total = price - discount;

      printCostRowRight('Pembayaran penuh', price);
      if (discount > 0) {
        printCostRowRight('Potongan harga', discount);
      }
      // printCostRowRight(`Pajak (${taxPercent}%)`, taxAmount);
      
      doc.moveTo(rightBoxX + 5, costY + 15).lineTo(rightBoxX + rightBoxWidth - 5, costY + 15).stroke();
      costY += 5;
      
      printCostRowRight('TOTAL', total, true);
      costY += 5; 

      // Gambar Kotak Biaya
      doc.rect(rightBoxX, costBoxTop + 10, rightBoxWidth, costY - costBoxTop).stroke();
      let finalCostY = costY + 15;
      

      // ============ BIAYA DAN TANGGUNGAN (KIRI BAWAH) ============
      
      let feeY = finalTypeY; // Mulai di bawah JENIS KEANGGOTAAN
      doc.font(fontBold).fontSize(10).text('BIAYA DAN TANGGUNGAN', leftColX, feeY);
      feeY += 15;
      doc.font(fontRegular).fontSize(9);
      
      const colBiaya1L = leftColX;
      const colBiaya2L = leftColX + 200;
      
      doc.text('1. Cuti Keanggotaan', colBiaya1L, feeY);
      doc.text('Rp. 100.000,- / bulan', colBiaya2L, feeY); 
      feeY += 15;
      
      doc.text('2. Ganti Kartu Member (hilang/rusak)', colBiaya1L, feeY);
      doc.text('Rp. 50.000,-', colBiaya2L, feeY);
      feeY += 25;
      
      let finalFeeY = feeY;

      // ============ HARAP DIPERHATIKAN (Full Width/Bawah) ============
      
      // Sinkronisasi Y untuk HARAP DIPERHATIKAN: pilih Y terendah dari kolom kiri atau kanan
      yPos = Math.max(finalFeeY, finalCostY); 
      
      if (yPos > pageHeight - 160) {
        doc.addPage();
        yPos = margin;
      }
      
      doc.font(fontBold).fontSize(10).text('HARAP DIPERHATIKAN', margin, yPos);
      yPos += 10;

      const rules = [
        'Anggota BORN FIT mematuhi "Peraturan Tata Tertib" serta peraturan - peraturan yang ada diberlakukan pada Klub.',
        'Keanggotaan klub ini tidak dapat dialihkan atau dipindahtangankan dengan cara apapun kepada pihak lain tanpa izin dan persetujuan tertulis terlebih dahulu dari Manajemen Klub.',
        'Apabila Anggota Klub dan Pelatih Pribadi melakukan transaksi diluar dari Manajemen BORN FIT maka yang bersangkutan akan diberhentikan secara sepihak oleh pihak Manajemen Klub.',
        'Dilarang membawa Pelatih Pribadi dari luar.',
        'Wajib memakai baju dan sepatu olahraga serta tidak boleh memakai celana jeans.',
        'Anak-anak berusia dibawah 12 tahun dilarang masuk area Klub.',
        'Manajemen Klub mempunyai wewenang untuk mengubah atau menambah peraturan yang ada dan yang diberlakukan di dalam Klub sesuai dengan kondisi dan kebutuhan Manajemen Klub (apabila diperlukan) tanpa wajib memberitahukan dan mendapat persetujuan terlebih dahulu baik dari Anggota Klub. Semua perubahan dan penambahan bersifat mengikat untuk dipatuhi setelah diberlakukan oleh Manajemen Klub.',
        'Segala macam biaya keanggotaan klub yang telah dibayarkan kepada pihak BORN FIT tidak dapat dikurangi/dikembalikan atau diubah ke dalam bentuk apapun sekalipun Anggota Klub tidak menggunakan fasilitas klub dengan alasan apapun.',
        'Demi keselamatan dan kenyamanan bersama, maka disarankan kepada Anggota untuk menjaga barang pribadi bawaannya sendiri. Segala bentuk kerusakan atau kehilangan menjadi tanggung jawab dari pribadi, dan Manajemen BORN FIT dibebaskan dari tanggung jawab tersebut.',
        'Manajemen Klub berhak memberhentikan keanggotaan klub BORN FIT apabila ditemukan pelanggaran peraturan dalam bentuk apapun yang dilakukan Anggota Klub di dalam klub BORN FIT dan semua transaksi yang telah dibayarkan tidak dapat dikembalikan. Contoh pelanggaran termasuk namun tidak terbatas pada, pelecehan seksual, tindakan asusila, pelatihan jenis apapun antar Anggota Klub, pencurian, etika beraktifitas di dalam club, pengambilan foto atau video yang dilarang atau terhadap Anggota Klub lainnya tanpa persetujuan dari Anggota tersebut dan lain sebagainya yang dapat dikategorikan sebagai pelanggaran oleh  Manajement BORN FIT.',
        'Setiap calon anggota yang berusia 12 (dua belas) hingga 18 (delapan belas) tahun wajib mendapatkan persetujuan serta pendampingan dari orang tua atau wali yang sah selama berada dan beraktivitas di fasilitas Born Fit.',
        'Orang tua atau wali bertanggung jawab penuh atas keselamatan, perilaku, serta penggunaan fasilitas oleh anggota yang berada dalam pendampingannya.',
        'Born Fit berhak menolak atau membatasi akses apabila ketentuan pendampingan tidak dipenuhi.',
        'Anggota menyatakan bahwa seluruh aktivitas latihan fisik mengandung risiko yang sepenuhnya dipahami dan diterima oleh anggota.',
        'Anggota setuju bahwa Born Fit tidak bertanggung jawab atas cedera, kerugian, atau dampak kesehatan yang timbul akibat kelalaian atau penggunaan fasilitas yang tidak sesuai prosedur oleh anggota.',
        'Dengan ini anggota melepaskan hak untuk mengajukan tuntutan, gugatan, klaim, atau permintaan kompensasi dalam bentuk apa pun terhadap Born Fit sepanjang Born Fit telah menjalankan standar operasional dan keselamatan secara wajar.',
        'Ketentuan pelepasan tuntutan ini mengikat anggota, orang tua/wali (jika anggota di bawah umur), serta pihak yang mewakili anggota.',
        'Anggota berkewajiban menggunakan seluruh fasilitas dan peralatan Born Fit secara benar sesuai instruksi dan standar keselamatan yang berlaku. Apabila terjadi kerusakan fasilitas, peralatan, atau aset perusahaan yang disebabkan oleh tindakan anggota, baik disengaja maupun karena kelalaian, maka anggota wajib: a). Bertanggung jawab penuh atas kerusakan tersebut. b). Memberikan ganti rugi sesuai nilai kerusakan yang ditentukan oleh Born Fit.',
        'Born Fit berhak menonaktifkan keanggotaan sementara hingga kewajiban ganti rugi dipenuhi.',
        'Setiap bentuk tindakan asusila, pelecehan, kekerasan fisik maupun verbal, tindakan tidak sopan, atau perilaku yang mengganggu kenyamanan anggota lain secara tegas dilarang di seluruh area Born Fit.',
        'Apabila tindakan anggota termasuk dalam kategori pelanggaran hukum, Born Fit berhak melaporkan kejadian tersebut kepada pihak berwenang.',
        'Dengan melakukan pembelian paket keanggotaan, anggota menyatakan telah membaca, memahami, dan menyetujui seluruh ketentuan dalam perjanjian ini, dan menyatakan dengan sadar mengerti dan tanpa adanya tindakan paksaan dari pihak manapun, telah setuju untuk terikat, tunduk dan mematuhi ketentuan yang berlaku baik tertulis atau yang berlaku di dalam club.'
      ];

      doc.font(fontRegular).fontSize(8);
      
      rules.forEach((rule, idx) => {
        // Page break check
        if (yPos > pageHeight - 120) {
          doc.addPage();
          yPos = margin;
        }

        const numText = `${idx + 1}.`;
        doc.text(numText, margin, yPos);
        
        doc.text(rule, margin + 15, yPos, {
          width: contentWidth - 15,
          align: 'justify'
        });
        
        yPos += doc.heightOfString(rule, { width: contentWidth - 15 }) + 4;
      });

      yPos += 15;

      // ============ SIGNATURE / FOOTER ============
      if (yPos > pageHeight - 200) {
        doc.addPage();
        yPos = margin;
      }

      // Pernyataan Persetujuan
      doc.fontSize(8).text(
        'Dengan ditandatanganinya lembaran ini, saya sebagai ANGGOTA KLUB, dengan ini menyatakan bahwa dengan sadar, mengerti dan tanpa adanya tindakan paksaan dari pihak manapun, telah setuju untuk terikat, tunduk dan mematuhi segala ketentuan yang tercantum pada PERJANJIAN KEANGGOTAAN.',
        margin, yPos, { align: 'justify', width: contentWidth }
      );
      yPos += 35;

      // Layout Tanda Tangan - 2 Kolom
      const signY = yPos;
      const leftX = margin + 30;
      const rightX = pageWidth - margin - 200;

      // === KOLOM KIRI: PETUGAS ===
      doc.fontSize(9).font(fontRegular);
      doc.text('Telah diserahkan kepada', leftX, signY);
      doc.font(fontBold).text('ANGGOTA KLUB', leftX, signY + 12);
      doc.font(fontRegular).text('pada tanggal ___________________', leftX, signY + 24);
      
      yPos = signY + 44;
      doc.fontSize(8).text('Tanda Tangan', leftX, yPos);
      yPos += 35; // Space untuk tanda tangan
      
      doc.fontSize(9).text('Nama Petugas :', leftX, yPos);
      
      // Garis untuk nama petugas
      const petugasLineY = yPos + 12;
      doc.moveTo(leftX + 75, petugasLineY).lineTo(leftX + 180, petugasLineY).stroke();

      // === KOLOM KANAN: ANGGOTA ===
      let rightYPos = signY;
      doc.fontSize(9).font(fontRegular);
      doc.text('Telah diterima dan dipahami', rightX, rightYPos);
      doc.font(fontBold).text('ANGGOTA KLUB', rightX, rightYPos + 12);
      doc.font(fontRegular).text('pada tanggal ___________________', rightX, rightYPos + 24);
      
      rightYPos = signY + 44;
      // Space untuk tanda tangan (35px seperti kolom kiri)
      rightYPos += 35;
      
      doc.fontSize(8).text('tanda tangan', rightX, rightYPos);
      rightYPos += 12;
      doc.fontSize(9).text(`nama anggota: ${user.name || ''}`, rightX, rightYPos);

      // Footer Note
      doc.font(fontOblique).fontSize(7).fillColor('#666666')
         .text('Catatan: Harga dapat berubah sewaktu-waktu', margin, pageHeight - 40, { align: 'center', width: contentWidth });

      doc.end();

      stream.on('finish', () => resolve(outputPath));
      stream.on('error', (err) => reject(err));

    } catch (error) {
      reject(error);
    }
  });
}