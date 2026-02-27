/**
 * Test Telegram Alert System
 * 
 * This is a simple test script to verify Telegram alerts are working
 * Run with: node src/utils/testTelegramAlert.js
 */

import { sendTelegramErrorAlert, sendTelegramMessage } from './telegramNotifier.js';
import 'dotenv/config';

async function testTelegramAlerts() {
  console.log('🧪 Testing Telegram Alert System...\n');

  // Check environment variables
  console.log('📋 Configuration Check:');
  console.log('  TELEGRAM_ALERTS_ENABLED:', process.env.TELEGRAM_ALERTS_ENABLED);
  console.log('  TELEGRAM_BOT_TOKEN:', process.env.TELEGRAM_BOT_TOKEN ? '✅ Set' : '❌ Not set');
  console.log('  TELEGRAM_CHAT_ID:', process.env.TELEGRAM_CHAT_ID ? '✅ Set' : '❌ Not set');
  console.log('');

  if (process.env.TELEGRAM_ALERTS_ENABLED !== 'true') {
    console.log('⚠️  Telegram alerts are disabled. Set TELEGRAM_ALERTS_ENABLED=true in .env');
    console.log('   Notifications will not be sent, but this is expected behavior.');
    console.log('');
  }

  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    console.log('❌ Missing required environment variables:');
    console.log('   Please set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env');
    console.log('   See TELEGRAM_ALERTS_SETUP.md for instructions');
    process.exit(1);
  }

  try {
    // Test 1: Send Info Message
    console.log('📤 Test 1: Sending info message...');
    await sendTelegramMessage('🧪 Test message from BornFit API - Info type', 'info');
    console.log('✅ Info message sent\n');
    await sleep(2000);

    // Test 2: Send Success Message
    console.log('📤 Test 2: Sending success message...');
    await sendTelegramMessage('🧪 Test message from BornFit API - Success type', 'success');
    console.log('✅ Success message sent\n');
    await sleep(2000);

    // Test 3: Send Warning Message
    console.log('📤 Test 3: Sending warning message...');
    await sendTelegramMessage('🧪 Test message from BornFit API - Warning type', 'warning');
    console.log('✅ Warning message sent\n');
    await sleep(2000);

    // Test 4: Send Error Alert (Simulated)
    console.log('📤 Test 4: Sending error alert...');
    await sendTelegramErrorAlert({
      action: 'test',
      entity: 'telegram_test',
      entity_id: 99999,
      flag_name: '🧪 Test Error Alert',
      message: 'This is a test error to verify Telegram integration is working correctly',
      user_name: 'test-user',
      error_code: 'TEST_ERROR',
      error_stack: 'Error: This is a test error\n    at testTelegramAlerts (testTelegramAlert.js:50:10)',
      ip_address: '127.0.0.1',
      timestamp: new Date()
    });
    console.log('✅ Error alert sent\n');

    console.log('✅ All tests completed successfully!');
    console.log('📱 Check your Telegram chat for 4 messages');
    console.log('');
    console.log('If you did not receive messages:');
    console.log('  1. Check your bot token and chat ID');
    console.log('  2. Make sure you have started the bot (/start)');
    console.log('  3. Check server logs for errors');
    console.log('  4. See TELEGRAM_ALERTS_SETUP.md for troubleshooting');

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Run tests
testTelegramAlerts();
