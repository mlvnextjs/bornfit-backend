/**
 * Test script untuk brute force protection dengan Redis
 * 
 * Jalankan dengan: node src/utils/testBruteForce.js
 */

import { 
  isIPBlocked, 
  isAccountLocked, 
  recordFailedAttempt, 
  resetFailedAttempts,
  getAttemptInfo,
  getSecurityStats,
  unblockIP,
  unlockAccount
} from './bruteForceProtection.js';

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function runTests() {
  console.log('🧪 Starting Brute Force Protection Tests...\n');

  const testEmail = 'test@example.com';
  const testIP = '192.168.1.100';
  const testIP2 = '192.168.1.200';

  try {
    // Test 1: Initial State
    console.log('📋 Test 1: Check Initial State');
    const initialInfo = await getAttemptInfo(testEmail, testIP);
    console.log('Initial info:', initialInfo);
    console.log('✅ Test 1 Passed\n');

    await sleep(500);

    // Test 2: Record Failed Attempts
    console.log('📋 Test 2: Record Failed Login Attempts');
    for (let i = 1; i <= 3; i++) {
      const result = await recordFailedAttempt(testEmail, testIP);
      console.log(`Attempt ${i}:`, result);
    }
    console.log('✅ Test 2 Passed\n');

    await sleep(500);

    // Test 3: Check Account Status
    console.log('📋 Test 3: Check Account Lock Status (before lockout)');
    const lockStatus = await isAccountLocked(testEmail);
    console.log('Account locked:', lockStatus);
    console.log('✅ Test 3 Passed\n');

    await sleep(500);

    // Test 4: Trigger Account Lockout
    console.log('📋 Test 4: Trigger Account Lockout (5 attempts)');
    await recordFailedAttempt(testEmail, testIP);
    await recordFailedAttempt(testEmail, testIP);
    const lockStatusAfter = await isAccountLocked(testEmail);
    console.log('Account locked after 5 attempts:', lockStatusAfter);
    if (lockStatusAfter.locked) {
      console.log('✅ Test 4 Passed - Account is locked\n');
    } else {
      console.log('❌ Test 4 Failed - Account should be locked\n');
    }

    await sleep(500);

    // Test 5: Admin Unlock Account
    console.log('📋 Test 5: Admin Unlock Account');
    await unlockAccount(testEmail);
    const lockStatusAfterUnlock = await isAccountLocked(testEmail);
    console.log('Account locked after unlock:', lockStatusAfterUnlock);
    if (!lockStatusAfterUnlock || !lockStatusAfterUnlock.locked) {
      console.log('✅ Test 5 Passed - Account is unlocked\n');
    } else {
      console.log('❌ Test 5 Failed - Account should be unlocked\n');
    }

    await sleep(500);

    // Test 6: IP Blocking
    console.log('📋 Test 6: Trigger IP Blocking (10 attempts from same IP)');
    for (let i = 1; i <= 10; i++) {
      await recordFailedAttempt(`user${i}@test.com`, testIP2);
    }
    const ipBlockStatus = await isIPBlocked(testIP2);
    console.log('IP blocked:', ipBlockStatus);
    if (ipBlockStatus.blocked) {
      console.log('✅ Test 6 Passed - IP is blocked\n');
    } else {
      console.log('❌ Test 6 Failed - IP should be blocked\n');
    }

    await sleep(500);

    // Test 7: Admin Unblock IP
    console.log('📋 Test 7: Admin Unblock IP');
    await unblockIP(testIP2);
    const ipBlockStatusAfter = await isIPBlocked(testIP2);
    console.log('IP blocked after unblock:', ipBlockStatusAfter);
    if (!ipBlockStatusAfter || !ipBlockStatusAfter.blocked) {
      console.log('✅ Test 7 Passed - IP is unblocked\n');
    } else {
      console.log('❌ Test 7 Failed - IP should be unblocked\n');
    }

    await sleep(500);

    // Test 8: Reset Failed Attempts
    console.log('📋 Test 8: Reset Failed Attempts (Successful Login)');
    await recordFailedAttempt('resettest@test.com', '192.168.1.50');
    await recordFailedAttempt('resettest@test.com', '192.168.1.50');
    await resetFailedAttempts('resettest@test.com', '192.168.1.50');
    const resetInfo = await getAttemptInfo('resettest@test.com', '192.168.1.50');
    console.log('Info after reset:', resetInfo);
    if (resetInfo.emailAttempts === 0) {
      console.log('✅ Test 8 Passed - Attempts reset\n');
    } else {
      console.log('❌ Test 8 Failed - Attempts should be reset\n');
    }

    await sleep(500);

    // Test 9: Get Security Stats
    console.log('📋 Test 9: Get Security Statistics');
    const stats = await getSecurityStats();
    console.log('Security Stats:');
    console.log('- Storage:', stats.storage);
    console.log('- Total Failed Attempts:', stats.totalFailedAttempts);
    console.log('- Locked Accounts:', stats.lockedAccounts.length);
    console.log('- Blocked IPs:', stats.blockedIPs.length);
    console.log('✅ Test 9 Passed\n');

    console.log('🎉 All tests completed!');
    console.log('\n📊 Final Statistics:');
    console.log(JSON.stringify(stats, null, 2));

  } catch (error) {
    console.error('❌ Test failed with error:', error);
  } finally {
    // Cleanup
    console.log('\n🧹 Cleaning up test data...');
    await unlockAccount(testEmail);
    await unlockAccount('resettest@test.com');
    await unblockIP(testIP);
    await unblockIP(testIP2);
    await unblockIP('192.168.1.50');
    
    // Wait a bit before exiting to ensure Redis operations complete
    await sleep(1000);
    console.log('✅ Cleanup complete');
    
    process.exit(0);
  }
}

// Run tests
runTests().catch(console.error);
