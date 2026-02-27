import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import path from 'path';
import { createBullBoard } from '@bull-board/api';
import { BullAdapter } from '@bull-board/api/bullAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { emailQueue } from './config/queue.js';

dotenv.config();

const allowedOrigins = process.env.CORS_ORIGINS.split(',');
const app = express();
app.use(express.json());

// Serve static files from uploads folder
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use(cors({
  origin: allowedOrigins,
  // origin: ['http://localhost:3000', 'http://localhost:3001', 'https://slow-fans-help.loca.lt'], // atau pakai '*' untuk semua origin
  credentials: true, // jika kamu kirim cookie atau Authorization header
}));

// Bull Board Dashboard Setup
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [new BullAdapter(emailQueue)],
  serverAdapter: serverAdapter,
});

// Mount Bull Board at /admin/queues
app.use('/admin/queues', serverAdapter.getRouter());

// routes utama
app.use('/api', routes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📊 Bull Board Dashboard: http://localhost:${PORT}/admin/queues`);
  
  // Start email worker
  import('./workers/emailWorker.js').then(() => {
    console.log('📬 Email worker initialized');
  }).catch(err => {
    console.error('❌ Failed to initialize email worker:', err);
  });

  // Start cron jobs
  import('./cron/index.js').then(() => {
    console.log('⏰ Cron jobs initialized and scheduled');
  }).catch(err => {
    console.error('❌ Failed to initialize cron jobs:', err);
  });
});
