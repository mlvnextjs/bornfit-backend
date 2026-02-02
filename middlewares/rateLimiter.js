import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';

// Rate limiter untuk login - maksimal 5 percobaan per 15 menit per IP
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 10, // maksimal 10 request
  message: {
    success: false,
    message: 'Too many login attempts from this IP, please try again after 15 minutes',
    data: null
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Skip successful requests
  skipSuccessfulRequests: true
});

// Speed limiter untuk login - memperlambat response setelah 3 percobaan
export const loginSpeedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 menit
  delayAfter: 2, // mulai delay setelah 2 request
  delayMs: (hits) => hits * 1000, // tambah 1 detik per percobaan
  maxDelayMs: 20000, // maksimal delay 20 detik
  // Skip successful requests
  skipSuccessfulRequests: true
});

// Rate limiter untuk API umum - maksimal 100 request per 15 menit
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later',
    data: null
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict limiter untuk operasi sensitif
export const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 jam
  max: 3, // maksimal 3 request per jam
  message: {
    success: false,
    message: 'Too many attempts, please try again after 1 hour',
    data: null
  },
  standardHeaders: true,
  legacyHeaders: false,
});
