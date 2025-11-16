import cron from 'node-cron';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

const PORT = process.env.PORT || 3000;
const REMINDER_URL = `http://localhost:${PORT}/classattendance/send-reminder`;
const TOKEN_PATH = path.join(__dirname, 'admin_token.txt');

cron.schedule('0 18 * * *', async () => {
  try {
    // Baca token dari file
    let adminToken = '';
    if (fs.existsSync(TOKEN_PATH)) {
      adminToken = fs.readFileSync(TOKEN_PATH, 'utf-8');
    }
    await axios.post(REMINDER_URL, {}, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    console.log('Send reminder email executed (H-1 kelas besok)');
  } catch (err) {
    console.error('Cron send reminder error:', err.message);
  }
});
