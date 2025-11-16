import cron from 'node-cron';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

// Konfigurasi login admin
const LOGIN_URL = 'http://localhost:3000/auth/login';
const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const TOKEN_PATH = path.join(__dirname, 'admin_token.txt');

// Update token setiap 1.5 jam (setiap 90 menit)
cron.schedule('*/90 * * * *', async () => {
  try {
    const response = await axios.post(LOGIN_URL, {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD
    });
    const token = response.data.token;
    // Simpan token ke file agar bisa dibaca oleh sendClassReminderCron.js
    fs.writeFileSync(TOKEN_PATH, token);
    console.log('Admin token updated:', token);
  } catch (err) {
    console.error('Cron update admin token error:', err.message);
  }
});

// Untuk sendClassReminderCron.js, baca token dari file admin_token.txt
