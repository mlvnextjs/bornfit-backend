/**
 * Admin CLI Tool - Security Management
 * Script untuk unlock account/unblock IP dari command line
 * 
 * Jalankan dengan:
 *   node src/utils/securityAdmin.js unlock-account email@example.com
 *   node src/utils/securityAdmin.js unblock-ip 192.168.1.100
 *   node src/utils/securityAdmin.js stats
 */

import { unlockAccount, unblockIP, getSecurityStats } from './bruteForceProtection.js';

const args = process.argv.slice(2);
const command = args[0];
const target = args[1];

async function runCommand() {
  try {
    switch (command) {
      case 'unlock-account':
        if (!target) {
          console.error('❌ Error: Email is required');
          console.log('Usage: node src/utils/securityAdmin.js unlock-account email@example.com');
          process.exit(1);
        }
        console.log(`🔓 Unlocking account: ${target}...`);
        await unlockAccount(target);
        console.log('✅ Account unlocked successfully');
        break;

      case 'unblock-ip':
        if (!target) {
          console.error('❌ Error: IP address is required');
          console.log('Usage: node src/utils/securityAdmin.js unblock-ip 192.168.1.100');
          process.exit(1);
        }
        console.log(`🔓 Unblocking IP: ${target}...`);
        await unblockIP(target);
        console.log('✅ IP unblocked successfully');
        break;

      case 'stats':
        console.log('📊 Fetching security statistics...\n');
        const stats = await getSecurityStats();
        console.log('Storage:', stats.storage);
        console.log('Total Issues:', stats.totalFailedAttempts);
        console.log('\nLocked Accounts:');
        stats.lockedAccounts.forEach(acc => {
          console.log(`  - ${acc.email} (until ${acc.until.toLocaleString()})`);
        });
        console.log('\nBlocked IPs:');
        stats.blockedIPs.forEach(ip => {
          console.log(`  - ${ip.ip} (until ${ip.until.toLocaleString()})`);
        });
        break;

      default:
        console.log('🔒 Security Admin Tool\n');
        console.log('Available commands:');
        console.log('  unlock-account <email>   - Unlock a locked account');
        console.log('  unblock-ip <ip>          - Unblock a blocked IP address');
        console.log('  stats                    - Show security statistics');
        console.log('\nExamples:');
        console.log('  node src/utils/securityAdmin.js unlock-account user@example.com');
        console.log('  node src/utils/securityAdmin.js unblock-ip 192.168.1.100');
        console.log('  node src/utils/securityAdmin.js stats');
        break;
    }

    // Wait a bit for async operations to complete
    await new Promise(resolve => setTimeout(resolve, 500));
    process.exit(0);

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

runCommand();
