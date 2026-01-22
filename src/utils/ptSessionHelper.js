/**
 * Helper functions for PT Session calculations
 */

/**
 * Calculate end date based on start date and PT session plan duration
 * @param {Date|string} startDate - Session start date
 * @param {Object} plan - PT Session Plan object with duration_value and duration_unit
 * @returns {Date} Calculated end date
 */
export function calculateEndDate(startDate, plan) {
  if (!startDate || !plan) {
    throw new Error('startDate and plan are required');
  }

  const start = new Date(startDate);
  const { duration_value, duration_unit } = plan;

  if (!duration_value || !duration_unit) {
    throw new Error('Plan must have duration_value and duration_unit');
  }

  let endDate = new Date(start);

  switch (duration_unit) {
    case 'day':
      endDate.setDate(endDate.getDate() + duration_value);
      break;
    case 'month':
      endDate.setMonth(endDate.getMonth() + duration_value);
      break;
    case 'year':
      endDate.setFullYear(endDate.getFullYear() + duration_value);
      break;
    default:
      throw new Error(`Invalid duration_unit: ${duration_unit}. Must be 'day', 'month', or 'year'`);
  }

  // Set to end of day (23:59:59.999) agar user bisa pakai sampai akhir hari
  // Misal: start 1 Jan + 7 hari = 8 Jan 00:00 → dikurangi 1ms jadi 7 Jan 23:59:59.999
  // endDate.setMilliseconds(-1);

  return endDate;
}

/**
 * Get effective end date for PT session
 * For active sessions: calculate from plan (retroactive updates apply)
 * For expired/completed sessions: use snapshot from database
 * @param {Object} ptSession - PersonalTrainerSession object with status, start_date, end_date, and pt_session_plan
 * @returns {Date} Effective end date
 */
export function getEffectiveEndDate(ptSession) {
  if (!ptSession) {
    throw new Error('ptSession is required');
  }

  // For active sessions, calculate from plan to allow retroactive updates
  if (ptSession.status === 'active' && ptSession.pt_session_plan) {
    return calculateEndDate(ptSession.start_date, ptSession.pt_session_plan);
  }

  // For expired/completed sessions, use historical snapshot
  return new Date(ptSession.end_date);
}

/**
 * Validate if a booking time is within session active period
 * @param {Date|string} bookingTime - Booking time to validate
 * @param {Object} ptSession - PersonalTrainerSession object
 * @returns {Object} { valid: boolean, message: string, effectiveEndDate: Date }
 */
export function validateBookingTime(bookingTime, ptSession) {
  const bookingDate = new Date(bookingTime);
  const startDate = new Date(ptSession.start_date);
  const effectiveEndDate = getEffectiveEndDate(ptSession);

  if (bookingDate < startDate) {
    return {
      valid: false,
      message: 'Session not yet active, cannot book before start_date.',
      effectiveEndDate,
    };
  }

  if (bookingDate > effectiveEndDate) {
    return {
      valid: false,
      message: 'Session expired, cannot book after end_date.',
      effectiveEndDate,
    };
  }

  return {
    valid: true,
    message: 'Booking time is valid',
    effectiveEndDate,
  };
}
