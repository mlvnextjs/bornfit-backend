import prisma from '../config/database.js';
import Redis from 'ioredis';

// Redis configuration
const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  maxRetriesPerRequest: 3,
  lazyConnect: true
});

// Connect to Redis
redis.connect().catch((err) => {
  console.error('❌ Redis connection failed for brute force protection:', err.message);
  console.log('⚠️  Falling back to in-memory storage');
});

// Event handlers
redis.on('connect', () => {
  console.log('✅ Redis connected for brute force protection');
});

redis.on('error', (err) => {
  console.error('❌ Redis error:', err.message);
});

// Fallback in-memory storage jika Redis tidak tersedia
const inMemoryStore = {
  failedAttempts: new Map(),
  blockedIPs: new Map(),
  lockedAccounts: new Map()
};

const MAX_ATTEMPTS = 5; // Maksimal percobaan
const LOCKOUT_DURATION = 15 * 60; // 15 menit (dalam detik untuk Redis TTL)
const IP_BLOCK_DURATION = 30 * 60; // 30 menit
const ACCOUNT_LOCK_DURATION = 30 * 60; // 30 menit

/**
 * Helper: Check if Redis is available
 */
const isRedisAvailable = () => {
  return redis.status === 'ready' || redis.status === 'connect';
};

/**
 * Cek apakah IP address diblokir
 */
export const isIPBlocked = async (ip) => {
  try {
    if (isRedisAvailable()) {
      const blocked = await redis.get(`ip_blocked:${ip}`);
      if (blocked) {
        const data = JSON.parse(blocked);
        return {
          blocked: true,
          remainingTime: Math.ceil((data.until - Date.now()) / 1000 / 60),
          attempts: data.attempts
        };
      }
      return false;
    }
  } catch (err) {
    console.error('Redis error in isIPBlocked:', err.message);
  }

  // Fallback to in-memory
  const blocked = inMemoryStore.blockedIPs.get(ip);
  if (!blocked) return false;

  if (Date.now() < blocked.until) {
    return {
      blocked: true,
      remainingTime: Math.ceil((blocked.until - Date.now()) / 1000 / 60),
      attempts: blocked.attempts
    };
  }

  inMemoryStore.blockedIPs.delete(ip);
  return false;
};

/**
 * Cek apakah akun dikunci
 */
export const isAccountLocked = async (email) => {
  try {
    if (isRedisAvailable()) {
      const locked = await redis.get(`account_locked:${email}`);
      if (locked) {
        const data = JSON.parse(locked);
        return {
          locked: true,
          remainingTime: Math.ceil((data.until - Date.now()) / 1000 / 60),
          attempts: data.attempts
        };
      }
      return false;
    }
  } catch (err) {
    console.error('Redis error in isAccountLocked:', err.message);
  }

  // Fallback to in-memory
  const locked = inMemoryStore.lockedAccounts.get(email);
  if (!locked) return false;

  if (Date.now() < locked.until) {
    return {
      locked: true,
      remainingTime: Math.ceil((locked.until - Date.now()) / 1000 / 60),
      attempts: locked.attempts
    };
  }

  inMemoryStore.lockedAccounts.delete(email);
  return false;
};

/**
 * Catat percobaan login yang gagal
 */
export const recordFailedAttempt = async (email, ip) => {
  const now = Date.now();
  
  try {
    if (isRedisAvailable()) {
      // Track by email
      const emailKey = `failed_attempts:${email}`;
      const emailData = await redis.get(emailKey);
      let emailAttempts = emailData ? JSON.parse(emailData) : { count: 0, firstAttempt: now, attempts: [] };
      
      emailAttempts.count++;
      emailAttempts.attempts.push({ timestamp: now, ip });
      
      // Reset jika sudah lewat window time
      if (now - emailAttempts.firstAttempt > LOCKOUT_DURATION * 1000) {
        emailAttempts = { count: 1, firstAttempt: now, attempts: [{ timestamp: now, ip }] };
      }
      
      // Simpan dengan TTL
      await redis.setex(emailKey, LOCKOUT_DURATION * 2, JSON.stringify(emailAttempts));
      
      // Kunci akun jika sudah melebihi batas
      if (emailAttempts.count >= MAX_ATTEMPTS) {
        await redis.setex(
          `account_locked:${email}`,
          ACCOUNT_LOCK_DURATION,
          JSON.stringify({
            until: now + (ACCOUNT_LOCK_DURATION * 1000),
            attempts: emailAttempts.count,
            ip: ip
          })
        );
      }

      // Track by IP
      const ipKey = `failed_attempts_ip:${ip}`;
      const ipData = await redis.get(ipKey);
      let ipAttempts = ipData ? JSON.parse(ipData) : { count: 0, firstAttempt: now, emails: [] };
      
      ipAttempts.count++;
      ipAttempts.emails.push({ email, timestamp: now });
      
      // Reset jika sudah lewat window time
      if (now - ipAttempts.firstAttempt > LOCKOUT_DURATION * 1000) {
        ipAttempts = { count: 1, firstAttempt: now, emails: [{ email, timestamp: now }] };
      }
      
      await redis.setex(ipKey, LOCKOUT_DURATION * 2, JSON.stringify(ipAttempts));

      // Blokir IP jika terlalu banyak percobaan
      if (ipAttempts.count >= MAX_ATTEMPTS * 2) {
        await redis.setex(
          `ip_blocked:${ip}`,
          IP_BLOCK_DURATION,
          JSON.stringify({
            until: now + (IP_BLOCK_DURATION * 1000),
            attempts: ipAttempts.count,
            emails: ipAttempts.emails.map(e => e.email)
          })
        );
      }

      return {
        emailAttempts: emailAttempts.count,
        ipAttempts: ipAttempts.count,
        remainingAttempts: MAX_ATTEMPTS - emailAttempts.count
      };
    }
  } catch (err) {
    console.error('Redis error in recordFailedAttempt:', err.message);
  }

  // Fallback to in-memory
  const emailAttempts = inMemoryStore.failedAttempts.get(email) || { count: 0, firstAttempt: now, attempts: [] };
  emailAttempts.count++;
  emailAttempts.attempts.push({ timestamp: now, ip });
  
  if (now - emailAttempts.firstAttempt > LOCKOUT_DURATION * 1000) {
    emailAttempts.count = 1;
    emailAttempts.firstAttempt = now;
    emailAttempts.attempts = [{ timestamp: now, ip }];
  }
  
  inMemoryStore.failedAttempts.set(email, emailAttempts);

  if (emailAttempts.count >= MAX_ATTEMPTS) {
    inMemoryStore.lockedAccounts.set(email, {
      until: now + (ACCOUNT_LOCK_DURATION * 1000),
      attempts: emailAttempts.count,
      ip: ip
    });
  }

  const ipKey = `ip:${ip}`;
  const ipAttempts = inMemoryStore.failedAttempts.get(ipKey) || { count: 0, firstAttempt: now, emails: [] };
  ipAttempts.count++;
  ipAttempts.emails.push({ email, timestamp: now });
  
  if (now - ipAttempts.firstAttempt > LOCKOUT_DURATION * 1000) {
    ipAttempts.count = 1;
    ipAttempts.firstAttempt = now;
    ipAttempts.emails = [{ email, timestamp: now }];
  }
  
  inMemoryStore.failedAttempts.set(ipKey, ipAttempts);

  if (ipAttempts.count >= MAX_ATTEMPTS * 2) {
    inMemoryStore.blockedIPs.set(ip, {
      until: now + (IP_BLOCK_DURATION * 1000),
      attempts: ipAttempts.count,
      emails: ipAttempts.emails.map(e => e.email)
    });
  }

  return {
    emailAttempts: emailAttempts.count,
    ipAttempts: ipAttempts.count,
    remainingAttempts: MAX_ATTEMPTS - emailAttempts.count
  };
};

/**
 * Reset percobaan login setelah berhasil
 */
export const resetFailedAttempts = async (email, ip) => {
  try {
    if (isRedisAvailable()) {
      await redis.del(`failed_attempts:${email}`);
      await redis.del(`failed_attempts_ip:${ip}`);
      await redis.del(`account_locked:${email}`);
      // Tidak reset blocked IP karena mungkin ada aktivitas mencurigakan
      return;
    }
  } catch (err) {
    console.error('Redis error in resetFailedAttempts:', err.message);
  }

  // Fallback to in-memory
  inMemoryStore.failedAttempts.delete(email);
  inMemoryStore.failedAttempts.delete(`ip:${ip}`);
  inMemoryStore.lockedAccounts.delete(email);
};

/**
 * Dapatkan informasi percobaan
 */
export const getAttemptInfo = async (email, ip) => {
  try {
    if (isRedisAvailable()) {
      const emailData = await redis.get(`failed_attempts:${email}`);
      const ipData = await redis.get(`failed_attempts_ip:${ip}`);
      const emailAttempts = emailData ? JSON.parse(emailData) : null;
      const ipAttempts = ipData ? JSON.parse(ipData) : null;
      
      return {
        emailAttempts: emailAttempts?.count || 0,
        ipAttempts: ipAttempts?.count || 0,
        remainingAttempts: MAX_ATTEMPTS - (emailAttempts?.count || 0),
        isEmailLocked: !!(await redis.get(`account_locked:${email}`)),
        isIPBlocked: !!(await redis.get(`ip_blocked:${ip}`))
      };
    }
  } catch (err) {
    console.error('Redis error in getAttemptInfo:', err.message);
  }

  // Fallback to in-memory
  const emailAttempts = inMemoryStore.failedAttempts.get(email);
  const ipAttempts = inMemoryStore.failedAttempts.get(`ip:${ip}`);
  
  return {
    emailAttempts: emailAttempts?.count || 0,
    ipAttempts: ipAttempts?.count || 0,
    remainingAttempts: MAX_ATTEMPTS - (emailAttempts?.count || 0),
    isEmailLocked: !!inMemoryStore.lockedAccounts.get(email),
    isIPBlocked: !!inMemoryStore.blockedIPs.get(ip)
  };
};

/**
 * Manual unblock IP (untuk admin)
 */
export const unblockIP = async (ip) => {
  try {
    if (isRedisAvailable()) {
      await redis.del(`ip_blocked:${ip}`);
      await redis.del(`failed_attempts_ip:${ip}`);
      return true;
    }
  } catch (err) {
    console.error('Redis error in unblockIP:', err.message);
  }

  // Fallback to in-memory
  inMemoryStore.blockedIPs.delete(ip);
  inMemoryStore.failedAttempts.delete(`ip:${ip}`);
  return true;
};

/**
 * Manual unlock account (untuk admin)
 */
export const unlockAccount = async (email) => {
  try {
    if (isRedisAvailable()) {
      await redis.del(`account_locked:${email}`);
      await redis.del(`failed_attempts:${email}`);
      return true;
    }
  } catch (err) {
    console.error('Redis error in unlockAccount:', err.message);
  }

  // Fallback to in-memory
  inMemoryStore.lockedAccounts.delete(email);
  inMemoryStore.failedAttempts.delete(email);
  return true;
};

/**
 * Cleanup expired entries (jalankan secara periodik)
 * Untuk Redis, TTL otomatis menghapus expired keys
 */
export const cleanupExpiredEntries = () => {
  const now = Date.now();
  
  // Cleanup locked accounts
  for (const [email, locked] of inMemoryStore.lockedAccounts.entries()) {
    if (now >= locked.until) {
      inMemoryStore.lockedAccounts.delete(email);
    }
  }
  
  // Cleanup blocked IPs
  for (const [ip, blocked] of inMemoryStore.blockedIPs.entries()) {
    if (now >= blocked.until) {
      inMemoryStore.blockedIPs.delete(ip);
    }
  }
  
  // Cleanup failed attempts
  for (const [key, attempt] of inMemoryStore.failedAttempts.entries()) {
    if (now - attempt.firstAttempt > LOCKOUT_DURATION * 2 * 1000) {
      inMemoryStore.failedAttempts.delete(key);
    }
  }
};

// Jalankan cleanup setiap 5 menit (hanya untuk in-memory fallback)
setInterval(cleanupExpiredEntries, 5 * 60 * 1000);

/**
 * Get statistics untuk monitoring
 */
export const getSecurityStats = async () => {
  try {
    if (isRedisAvailable()) {
      // Scan Redis keys untuk locked accounts dan blocked IPs
      const lockedAccountKeys = await redis.keys('account_locked:*');
      const blockedIPKeys = await redis.keys('ip_blocked:*');
      
      const lockedAccounts = [];
      for (const key of lockedAccountKeys) {
        const data = await redis.get(key);
        if (data) {
          const parsed = JSON.parse(data);
          lockedAccounts.push({
            email: key.replace('account_locked:', ''),
            until: new Date(parsed.until),
            attempts: parsed.attempts,
            ip: parsed.ip
          });
        }
      }

      const blockedIPs = [];
      for (const key of blockedIPKeys) {
        const data = await redis.get(key);
        if (data) {
          const parsed = JSON.parse(data);
          blockedIPs.push({
            ip: key.replace('ip_blocked:', ''),
            until: new Date(parsed.until),
            attempts: parsed.attempts,
            emails: parsed.emails
          });
        }
      }

      return {
        storage: 'redis',
        totalFailedAttempts: lockedAccountKeys.length + blockedIPKeys.length,
        lockedAccounts,
        blockedIPs
      };
    }
  } catch (err) {
    console.error('Redis error in getSecurityStats:', err.message);
  }

  // Fallback to in-memory
  return {
    storage: 'in-memory',
    totalFailedAttempts: inMemoryStore.failedAttempts.size,
    lockedAccounts: Array.from(inMemoryStore.lockedAccounts.entries()).map(([email, data]) => ({
      email,
      until: new Date(data.until),
      attempts: data.attempts,
      ip: data.ip
    })),
    blockedIPs: Array.from(inMemoryStore.blockedIPs.entries()).map(([ip, data]) => ({
      ip,
      until: new Date(data.until),
      attempts: data.attempts,
      emails: data.emails
    }))
  };
};
