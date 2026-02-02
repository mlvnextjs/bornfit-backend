/**
 * Redis Security Monitor
 * Script untuk monitoring security statistics dari Redis
 * 
 * Jalankan dengan: node src/utils/securityMonitor.js
 */

import Redis from 'ioredis';
import { getSecurityStats } from './bruteForceProtection.js';

const redis = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
});

async function showStats() {
  console.clear();
  console.log('🔒 BRUTE FORCE PROTECTION - SECURITY MONITOR');
  console.log('='.repeat(60));
  console.log(`Timestamp: ${new Date().toLocaleString()}\n`);

  try {
    const stats = await getSecurityStats();
    
    console.log(`📊 Storage Type: ${stats.storage.toUpperCase()}`);
    console.log(`📈 Total Tracked Issues: ${stats.totalFailedAttempts}\n`);

    // Locked Accounts
    console.log('🔐 LOCKED ACCOUNTS:');
    console.log('-'.repeat(60));
    if (stats.lockedAccounts.length === 0) {
      console.log('   ✅ No locked accounts\n');
    } else {
      stats.lockedAccounts.forEach((acc, idx) => {
        console.log(`   ${idx + 1}. Email: ${acc.email}`);
        console.log(`      Until: ${acc.until.toLocaleString()}`);
        console.log(`      Attempts: ${acc.attempts}`);
        console.log(`      From IP: ${acc.ip}`);
        console.log('');
      });
    }

    // Blocked IPs
    console.log('🚫 BLOCKED IP ADDRESSES:');
    console.log('-'.repeat(60));
    if (stats.blockedIPs.length === 0) {
      console.log('   ✅ No blocked IPs\n');
    } else {
      stats.blockedIPs.forEach((ip, idx) => {
        console.log(`   ${idx + 1}. IP: ${ip.ip}`);
        console.log(`      Until: ${ip.until.toLocaleString()}`);
        console.log(`      Attempts: ${ip.attempts}`);
        console.log(`      Targeted emails: ${ip.emails.join(', ')}`);
        console.log('');
      });
    }

    // Redis Info (if using Redis)
    if (stats.storage === 'redis') {
      console.log('📡 REDIS INFORMATION:');
      console.log('-'.repeat(60));
      
      const info = await redis.info('stats');
      const lines = info.split('\r\n');
      const totalCommands = lines.find(l => l.startsWith('total_commands_processed:'));
      const keyspace = await redis.info('keyspace');
      
      if (totalCommands) {
        console.log(`   ${totalCommands}`);
      }
      console.log(`   Redis Status: ${redis.status}`);
      console.log('');
    }

    console.log('='.repeat(60));
    console.log('Press Ctrl+C to exit | Refreshing every 5 seconds...');

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Show stats immediately
showStats();

// Refresh every 5 seconds
const interval = setInterval(showStats, 5000);

// Cleanup on exit
process.on('SIGINT', async () => {
  clearInterval(interval);
  console.log('\n\n👋 Monitoring stopped');
  await redis.quit();
  process.exit(0);
});
