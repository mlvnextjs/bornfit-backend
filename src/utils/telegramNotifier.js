/**
 * Telegram Notifier Utility
 * Auto-send alerts to Telegram when errors occur in the system
 */

/**
 * Send error alert to Telegram Bot
 * @param {Object} errorDetails - Error details from audit log
 * @param {string} errorDetails.action - Action type
 * @param {string} errorDetails.entity - Entity name
 * @param {number} errorDetails.entity_id - Entity ID
 * @param {string} errorDetails.flag_name - Error description
 * @param {string} errorDetails.message - Error message
 * @param {string} errorDetails.user_name - User who triggered the error
 * @param {string} errorDetails.error_code - Error code
 * @param {string} errorDetails.error_stack - Error stack trace
 * @param {string} errorDetails.ip_address - Client IP
 */
export const sendTelegramErrorAlert = async (errorDetails) => {
  // Check if Telegram is configured
  const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
  const TELEGRAM_ENABLED = process.env.TELEGRAM_ALERTS_ENABLED === 'true';

  // Skip if Telegram not configured or disabled
  if (!TELEGRAM_ENABLED || !TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    return;
  }

  try {
    const {
      action,
      entity,
      entity_id,
      flag_name,
      message,
      user_name,
      error_code,
      error_stack,
      ip_address,
      timestamp
    } = errorDetails;

    // Format timestamp to WIB (subtract 7 hours)
    const dateObj = timestamp ? new Date(timestamp) : new Date();
    dateObj.setHours(dateObj.getHours() - 7);
    const timeWIB = dateObj.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

    // Build error message for Telegram
    let telegramMessage = `🚨 *BORNFIT ERROR ALERT* 🚨\n\n`;
    telegramMessage += `⏰ *Time:* ${timeWIB} WIB\n`;
    telegramMessage += `🔴 *Error:* ${flag_name || 'Unknown Error'}\n`;
    telegramMessage += `📝 *Message:* ${message || 'No message'}\n\n`;
    
    telegramMessage += `📁 *Details:*\n`;
    telegramMessage += `• Action: ${action || 'N/A'}\n`;
    telegramMessage += `• Entity: ${entity || 'N/A'}\n`;
    if (entity_id) telegramMessage += `• Entity ID: ${entity_id}\n`;
    telegramMessage += `• User: ${user_name || 'system'}\n`;
    if (error_code) telegramMessage += `• Error Code: ${error_code}\n`;
    if (ip_address && ip_address !== 'cron-scheduler') {
      telegramMessage += `• IP Address: ${ip_address}\n`;
    }

    // Add stack trace if available (truncate if too long)
    if (error_stack && process.env.NODE_ENV !== 'production') {
      const stackPreview = error_stack.substring(0, 500);
      telegramMessage += `\n🔍 *Stack Trace:*\n\`\`\`\n${stackPreview}${error_stack.length > 500 ? '...' : ''}\n\`\`\``;
    }

    // Add footer
    telegramMessage += `\n\n💡 *Check audit logs for full details*`;

    // Send to Telegram
    const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    
    const response = await fetch(telegramApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: telegramMessage,
        parse_mode: 'Markdown',
        disable_web_page_preview: true
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('[TELEGRAM] Failed to send alert:', errorData);
    } else {
      console.log('[TELEGRAM] Error alert sent successfully');
    }
  } catch (err) {
    // Don't throw - Telegram notification failure should not break the main flow
    console.error('[TELEGRAM] Error sending alert:', err.message);
  }
};

/**
 * Send custom message to Telegram
 * @param {string} message - Custom message to send
 * @param {string} type - Message type: 'info', 'warning', 'success', 'error'
 */
export const sendTelegramMessage = async (message, type = 'info') => {
  const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
  const TELEGRAM_ENABLED = process.env.TELEGRAM_ALERTS_ENABLED === 'true';

  if (!TELEGRAM_ENABLED || !TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    return;
  }

  try {
    const icons = {
      info: 'ℹ️',
      warning: '⚠️',
      success: '✅',
      error: '🚨'
    };

    const icon = icons[type] || icons.info;
    const timeWIB = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    
    const telegramMessage = `${icon} *BORNFIT NOTIFICATION*\n\n${message}\n\n⏰ ${timeWIB} WIB`;

    const telegramApiUrl = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    
    await fetch(telegramApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: telegramMessage,
        parse_mode: 'Markdown',
      }),
    });
  } catch (err) {
    console.error('[TELEGRAM] Error sending message:', err.message);
  }
};
