import { Parser } from 'json2csv';
import XLSX from 'xlsx';
import { ptSessionReportRepository } from './ptSessionReport.repository.js';
import { success, error, cleanPrismaError } from '../../../utils/apiResponse.js';
import { getClientIp, getUserAgent } from '../../../utils/auditLogger.js';
import { logAndRespond } from '../../../utils/logAndRespond.js';
import { formatToWIB } from '../../../utils/format.js';

export const ptSessionReportController = {
  // Get PT Session data for table display
  async getData(req, res) {
    try {
      const { start_date, end_date, user_member_id, user_pt_id, pt_session_plan_id, status, page = 1, limit = 50, search = '' } = req.query;

      const bookings = await ptSessionReportRepository.getPTSessionBookings({
        start_date,
        end_date,
        user_member_id,
        user_pt_id,
        pt_session_plan_id,
        status
      });

      // Format data untuk tabel
      let formattedData = bookings.map(b => ({
        id: b.id,
        booking_id: b.id,
        member_name: b.user_member.name,
        member_email: b.user_member.email,
        member_phone: b.user_member.phone,
        member_qr: b.user_member.qr_code,
        trainer_name: b.personal_trainer_session.user_pt.name,
        trainer_email: b.personal_trainer_session.user_pt.email,
        trainer_qr: b.personal_trainer_session.user_pt.qr_code,
        plan_name: b.pt_session_plan.name,
        plan_price: b.pt_session_plan.price,
        max_sessions: b.pt_session_plan.max_session,
        minutes_per_session: b.pt_session_plan.minutes_per_session,
        booking_time: b.booking_time,
        status: b.status,
        created_at: b.created_at
      }));

      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        formattedData = formattedData.filter(item =>
          (item.member_name && item.member_name.toLowerCase().includes(searchLower)) ||
          (item.member_email && item.member_email.toLowerCase().includes(searchLower)) ||
          (item.trainer_name && item.trainer_name.toLowerCase().includes(searchLower)) ||
          (item.trainer_email && item.trainer_email.toLowerCase().includes(searchLower)) ||
          (item.plan_name && item.plan_name.toLowerCase().includes(searchLower)) ||
          (item.status && item.status.toLowerCase().includes(searchLower))
        );
      }

      // Simple pagination
      const pageNum = Number(page);
      const limitNum = Number(limit);
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = startIndex + limitNum;
      const paginatedData = formattedData.slice(startIndex, endIndex);

      return await logAndRespond({
        res,
        success: true,
        message: 'PT session data fetched successfully',
        data: {
          data: paginatedData,
          pagination: {
            total: formattedData.length,
            page: pageNum,
            limit: limitNum,
            total_pages: Math.ceil(formattedData.length / limitNum)
          }
        },
        logParams: {
          action: 'fetch',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'get PT session data for table display',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session data fetched successfully: ${paginatedData.length} records returned`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'get PT session data failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT session data: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Get PT Session Summary (JSON)
  async getSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;

      const summary = await ptSessionReportRepository.getPTSessionSummary({
        start_date,
        end_date
      });

      return await logAndRespond({
        res,
        success: true,
        message: 'PT session summary fetched successfully',
        data: summary,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'get PT session summary',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session summary fetched successfully`,
        },
        statusCode: 200
      });
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'fetch',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'get PT session summary failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to fetch PT session summary: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Bookings to CSV
  async exportBookingsCSV(req, res) {
    try {
      const { start_date, end_date, user_member_id, user_pt_id, pt_session_plan_id, status } = req.query;

      const bookings = await ptSessionReportRepository.getPTSessionBookings({
        start_date,
        end_date,
        user_member_id,
        user_pt_id,
        pt_session_plan_id,
        status
      });

      if (bookings.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session bookings found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session bookings CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session bookings CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const csvData = bookings.map(b => {
        const maxSessions = b.pt_session_plan.max_session;
        // Get all bookings for this member in this PT session, sorted by booking time
        const memberBookings = bookings
          .filter(booking => 
            booking.personal_trainer_session.id === b.personal_trainer_session.id &&
            booking.user_member.id === b.user_member.id && booking.status == "completed"
          )
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        
        // Find the position of current booking (1-based index)
        const currentSession = memberBookings.findIndex(booking => booking.id === b.id && booking.status == "completed") + 1;
        const remainingDisplay = `="${currentSession}/${maxSessions}"`;

        return {
          booking_id: b.id,
          member_name: b.user_member.name,
          member_email: b.user_member.email,
          member_phone: b.user_member.phone,
          member_qr: b.user_member.qr_code,
          trainer_name: b.personal_trainer_session.user_pt.name,
          trainer_email: b.personal_trainer_session.user_pt.email,
          trainer_qr: b.personal_trainer_session.user_pt.qr_code,
          plan_name: b.pt_session_plan.name,
          plan_price: b.pt_session_plan.price,
          max_sessions: b.pt_session_plan.max_session,
          minutes_per_session: b.pt_session_plan.minutes_per_session,
          remaining: remainingDisplay,
          booking_time: formatToWIB(b.booking_time),
          status: b.status,
          created_at: formatToWIB(b.created_at)
        };
      });

      const fields = ['booking_id', 'member_name', 'member_email', 'member_phone', 'member_qr', 'trainer_name', 'trainer_email', 'trainer_qr', 'plan_name', 'plan_price', 'max_sessions', 'minutes_per_session', 'remaining', 'booking_time', 'status', 'created_at'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session bookings CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session bookings CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session bookings CSV exported successfully: ${bookings.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'text/csv');
      res.attachment(`pt_session_bookings_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session bookings CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session bookings CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Bookings to Excel
  async exportBookingsExcel(req, res) {
    try {
      const { start_date, end_date, user_member_id, user_pt_id, pt_session_plan_id, status } = req.query;

      const bookings = await ptSessionReportRepository.getPTSessionBookings({
        start_date,
        end_date,
        user_member_id,
        user_pt_id,
        pt_session_plan_id,
        status
      });

      if (bookings.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session bookings found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session bookings Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session bookings Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const excelData = bookings.map(b => {
        const maxSessions = b.pt_session_plan.max_session;
        // Get all bookings for this member in this PT session, sorted by booking time
        const memberBookings = bookings
          .filter(booking => 
            booking.personal_trainer_session.id === b.personal_trainer_session.id &&
            booking.user_member.id === b.user_member.id && 
            booking.status == "completed"
          )
          .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        
        // Find the position of current booking (1-based index)
        const currentSession = memberBookings.findIndex(booking => booking.id === b.id && booking.status == "completed") + 1;
        const remainingDisplay = `${currentSession}/${maxSessions}`;

        return {
          'Booking ID': b.id,
          'Member Name': b.user_member.name,
          'Member Email': b.user_member.email,
          'Member Phone': b.user_member.phone,
          'Member QR': b.user_member.qr_code,
          'Trainer Name': b.personal_trainer_session.user_pt.name,
          'Trainer Email': b.personal_trainer_session.user_pt.email,
          'Trainer QR': b.personal_trainer_session.user_pt.qr_code,
          'Plan Name': b.pt_session_plan.name,
          'Plan Price': b.pt_session_plan.price,
          'Max Sessions': b.pt_session_plan.max_session,
          'Minutes Per Session': b.pt_session_plan.minutes_per_session,
          'Remaining': remainingDisplay,
          'Booking Time': formatToWIB(b.booking_time),
          'Status': b.status,
          'Created At': formatToWIB(b.created_at)
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'PT Session Bookings');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session bookings Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session bookings Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session bookings Excel exported successfully: ${bookings.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`pt_session_bookings_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session bookings Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session bookings Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Attendance to CSV
  async exportAttendanceCSV(req, res) {
    try {
      const { start_date, end_date, user_id, ptsession_id } = req.query;

      const attendance = await ptSessionReportRepository.getPTSessionAttendance({
        start_date,
        end_date,
        user_id,
        ptsession_id
      });

      if (attendance.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session attendance found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session attendance CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session attendance CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const csvData = attendance.map(a => ({
        checkin_id: a.id,
        member_name: a.user.name,
        member_email: a.user.email,
        member_phone: a.user.phone,
        member_qr: a.user.qr_code,
        trainer_name: a.ptsession.user_pt.name,
        trainer_email: a.ptsession.user_pt.email,
        session_member_name: a.ptsession.user_member.name,
        plan_name: a.ptsession.pt_session_plan.name,
        minutes_per_session: a.ptsession.pt_session_plan.minutes_per_session,
        checkin_time: formatToWIB(a.checkin_time),
        latitude: a.latitude,
        longitude: a.longitude
      }));

      const fields = ['checkin_id', 'member_name', 'member_email', 'member_phone', 'member_qr', 'trainer_name', 'trainer_email', 'session_member_name', 'plan_name', 'minutes_per_session', 'checkin_time', 'latitude', 'longitude'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session attendance CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session attendance CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session attendance CSV exported successfully: ${attendance.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'text/csv');
      res.attachment(`pt_session_attendance_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session attendance CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session attendance CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Attendance to Excel
  async exportAttendanceExcel(req, res) {
    try {
      const { start_date, end_date, user_id, ptsession_id } = req.query;

      const attendance = await ptSessionReportRepository.getPTSessionAttendance({
        start_date,
        end_date,
        user_id,
        ptsession_id
      });

      if (attendance.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session attendance found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session attendance Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session attendance Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const excelData = attendance.map(a => ({
        'Checkin ID': a.id,
        'Member Name': a.user.name,
        'Member Email': a.user.email,
        'Member Phone': a.user.phone,
        'Member QR': a.user.qr_code,
        'Trainer Name': a.ptsession.user_pt.name,
        'Trainer Email': a.ptsession.user_pt.email,
        'Session Member Name': a.ptsession.user_member.name,
        'Plan Name': a.ptsession.pt_session_plan.name,
        'Minutes Per Session': a.ptsession.pt_session_plan.minutes_per_session,
        'Checkin Time': formatToWIB(a.checkin_time),
        'Latitude': a.latitude,
        'Longitude': a.longitude
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'PT Session Attendance');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session attendance Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session attendance Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session attendance Excel exported successfully: ${attendance.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`pt_session_attendance_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session attendance Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session attendance Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Sessions to CSV
  async exportSessionsCSV(req, res) {
    try {
      const { start_date, end_date, user_member_id, user_pt_id, pt_session_plan_id, status } = req.query;

      const sessions = await ptSessionReportRepository.getPTSessions({
        start_date,
        end_date,
        user_member_id,
        user_pt_id,
        pt_session_plan_id,
        status
      });

      if (sessions.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT sessions found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT sessions CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT sessions CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const csvData = sessions.map(s => ({
        session_id: s.id,
        member_name: s.user_member.name,
        member_email: s.user_member.email,
        member_phone: s.user_member.phone,
        member_qr: s.user_member.qr_code,
        trainer_name: s.user_pt.name,
        trainer_email: s.user_pt.email,
        trainer_qr: s.user_pt.qr_code,
        plan_name: s.pt_session_plan.name,
        plan_price: s.pt_session_plan.price,
        max_sessions: s.pt_session_plan.max_session,
        minutes_per_session: s.pt_session_plan.minutes_per_session,
        remaining_session: s.remaining_session,
        status: s.status,
        start_date: formatToWIB(s.start_date),
        end_date: formatToWIB(s.end_date),
        created_at: formatToWIB(s.created_at)
      }));

      const fields = ['session_id', 'member_name', 'member_email', 'member_phone', 'member_qr', 'trainer_name', 'trainer_email', 'trainer_qr', 'plan_name', 'plan_price', 'max_sessions', 'minutes_per_session', 'remaining_session', 'status', 'start_date', 'end_date', 'created_at'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT sessions CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT sessions CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT sessions CSV exported successfully: ${sessions.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'text/csv');
      res.attachment(`pt_sessions_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT sessions CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT sessions CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Sessions to Excel
  async exportSessionsExcel(req, res) {
    try {
      const { start_date, end_date, user_member_id, user_pt_id, pt_session_plan_id, status } = req.query;

      const sessions = await ptSessionReportRepository.getPTSessions({
        start_date,
        end_date,
        user_member_id,
        user_pt_id,
        pt_session_plan_id,
        status
      });

      if (sessions.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT sessions found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT sessions Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT sessions Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const excelData = sessions.map(s => ({
        'Session ID': s.id,
        'Member Name': s.user_member.name,
        'Member Email': s.user_member.email,
        'Member Phone': s.user_member.phone,
        'Member QR': s.user_member.qr_code,
        'Trainer Name': s.user_pt.name,
        'Trainer Email': s.user_pt.email,
        'Trainer QR': s.user_pt.qr_code,
        'Plan Name': s.pt_session_plan.name,
        'Plan Price': s.pt_session_plan.price,
        'Max Sessions': s.pt_session_plan.max_session,
        'Minutes Per Session': s.pt_session_plan.minutes_per_session,
        'Remaining Sessions': s.remaining_session,
        'Status': s.status,
        'Start Date': formatToWIB(s.start_date),
        'End Date': formatToWIB(s.end_date),
        'Created At': formatToWIB(s.created_at)
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'PT Sessions');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT sessions Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT sessions Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT sessions Excel exported successfully: ${sessions.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`pt_sessions_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT sessions Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT sessions Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export Trainer Performance to CSV
  async exportTrainerPerformanceCSV(req, res) {
    try {
      const { start_date, end_date, user_pt_id } = req.query;

      const performance = await ptSessionReportRepository.getTrainerPerformance({
        start_date,
        end_date,
        user_pt_id
      });

      if (performance.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No trainer performance data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export trainer performance CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export trainer performance CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const csvData = [];
      
      performance.forEach(p => {
        p.session_breakdown.forEach(sb => {
          csvData.push({
            trainer_id: p.trainer_id,
            trainer_name: p.trainer_name,
            trainer_email: p.trainer_email,
            total_completed_sessions: p.total_completed_sessions,
            total_unique_members: p.total_unique_members,
            plan_name: sb.plan_name,
            sessions_for_plan: sb.sessions
          });
        });
      });

      const fields = ['trainer_id', 'trainer_name', 'trainer_email', 'total_completed_sessions', 'total_unique_members', 'plan_name', 'sessions_for_plan'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Trainer performance CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export trainer performance CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Trainer performance CSV exported successfully: ${performance.length} trainers`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'text/csv');
      res.attachment(`trainer_performance_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export trainer performance CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export trainer performance CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export Trainer Performance to Excel
  async exportTrainerPerformanceExcel(req, res) {
    try {
      const { start_date, end_date, user_pt_id } = req.query;

      const performance = await ptSessionReportRepository.getTrainerPerformance({
        start_date,
        end_date,
        user_pt_id
      });

      if (performance.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No trainer performance data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export trainer performance Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export trainer performance Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const excelData = [];
      
      performance.forEach(p => {
        p.session_breakdown.forEach(sb => {
          excelData.push({
            'Trainer ID': p.trainer_id,
            'Trainer Name': p.trainer_name,
            'Trainer Email': p.trainer_email,
            'Total Completed Sessions': p.total_completed_sessions,
            'Total Unique Members': p.total_unique_members,
            'Plan Name': sb.plan_name,
            'Sessions for Plan': sb.sessions
          });
        });
      });

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Trainer Performance');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'Trainer performance Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export trainer performance Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Trainer performance Excel exported successfully: ${performance.length} trainers`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`trainer_performance_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export trainer performance Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export trainer performance Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Revenue to CSV
  async exportRevenueCSV(req, res) {
    try {
      const { start_date, end_date, pt_session_plan_id } = req.query;

      const sessions = await ptSessionReportRepository.getPTSessionRevenue({
        start_date,
        end_date,
        pt_session_plan_id
      });

      if (sessions.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session revenue data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session revenue CSV - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session revenue CSV failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const csvData = sessions.map(s => ({
        session_id: s.id,
        member_name: s.user_member.name,
        member_email: s.user_member.email,
        member_qr: s.user_member.qr_code,
        trainer_name: s.user_pt.name,
        trainer_email: s.user_pt.email,
        trainer_qr: s.user_pt.qr_code,
        plan_name: s.pt_session_plan.name,
        price: s.pt_session_plan.price,
        max_sessions: s.pt_session_plan.max_session,
        status: s.status,
        created_at: formatToWIB(s.created_at)
      }));

      const fields = ['session_id', 'member_name', 'member_email', 'member_qr', 'trainer_name', 'trainer_email', 'trainer_qr', 'plan_name', 'price', 'max_sessions', 'status', 'created_at'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session revenue CSV exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session revenue CSV',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session revenue CSV exported successfully: ${sessions.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'text/csv');
      res.attachment(`pt_session_revenue_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session revenue CSV failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session revenue CSV: ${err.message}`,
        },
        statusCode: 500
      });
    }
  },

  // Export PT Session Revenue to Excel
  async exportRevenueExcel(req, res) {
    try {
      const { start_date, end_date, pt_session_plan_id } = req.query;

      const sessions = await ptSessionReportRepository.getPTSessionRevenue({
        start_date,
        end_date,
        pt_session_plan_id
      });

      if (sessions.length === 0) {
        return await logAndRespond({
          res,
          success: false,
          message: 'No PT session revenue data found for the given filters',
          data: null,
          logParams: {
            action: 'export',
            entity: 'pt_session_report',
            entity_id: null,
            flag_name: 'export PT session revenue Excel - no data found',
            user_name: req.user?.name || 'system',
            user_email: req.user?.email || null,
            user_id: req.user?.id ? String(req.user?.id) : null,
            request_body: req.query,
            ip_address: getClientIp(req),
            user_agent: getUserAgent(req),
            message: 'Export PT session revenue Excel failed: No data found for the given filters',
          },
          statusCode: 404
        });
      }

      const excelData = sessions.map(s => ({
        'Session ID': s.id,
        'Member Name': s.user_member.name,
        'Member Email': s.user_member.email,
        'Member QR': s.user_member.qr_code,
        'Trainer Name': s.user_pt.name,
        'Trainer Email': s.user_pt.email,
        'Trainer QR': s.user_pt.qr_code,
        'Plan Name': s.pt_session_plan.name,
        'Price': s.pt_session_plan.price,
        'Max Sessions': s.pt_session_plan.max_session,
        'Status': s.status,
        'Created At': formatToWIB(s.created_at)
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'PT Session Revenue');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      // Log success
      await logAndRespond({
        res: null, // Don't send response yet
        success: true,
        message: 'PT session revenue Excel exported successfully',
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session revenue Excel',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `PT session revenue Excel exported successfully: ${sessions.length} records`,
        },
        statusCode: 200
      });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`pt_session_revenue_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (err) {
      return await logAndRespond({
        res,
        success: false,
        message: cleanPrismaError(err),
        data: null,
        logParams: {
          action: 'export',
          entity: 'pt_session_report',
          entity_id: null,
          flag_name: 'export PT session revenue Excel failed',
          user_name: req.user?.name || 'system',
          user_email: req.user?.email || null,
          user_id: req.user?.id ? String(req.user?.id) : null,
          request_body: req.query,
          ip_address: getClientIp(req),
          user_agent: getUserAgent(req),
          message: `Failed to export PT session revenue Excel: ${err.message}`,
        },
        statusCode: 500
      });
    }
  }
};
