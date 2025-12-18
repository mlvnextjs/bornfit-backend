import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import path from 'path';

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

// routes utama
app.use('/api', routes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log("version:", process.env.APP_VERSION);
});
