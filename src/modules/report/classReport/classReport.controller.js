import { Parser } from 'json2csv';
import XLSX from 'xlsx';
import { classReportRepository } from './classReport.repository.js';

// Helper function to format datetime to WIB
const formatToWIB = (date) => {
  if (!date) return '';
  const wibDate = new Date(date);
  return wibDate.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
};

// Helper function to format currency
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(amount);
};

export const classReportController = {
  // Get Class data for table display
  async getData(req, res) {
    try {
      const { start_date, end_date, event_plan_id, instructor_id, class_type, page = 1, limit = 50, search = '' } = req.query;

      const classes = await classReportRepository.getClasses({
        start_date,
        end_date,
        event_plan_id,
        instructor_id,
        class_type
      });

      // Format data untuk tabel
      let formattedData = classes.map(c => {
        const checkedInCount = c.attendances.filter(a => a.status === 'checked_in').length;
        const bookedCount = c.attendances.filter(a => a.status === 'booked').length;
        const cancelledCount = c.attendances.filter(a => a.status === 'cancelled').length;
        const totalRevenue = c.classPurchases.reduce((sum, p) => sum + p.price, 0);

        return {
          id: c.id,
          class_id: c.id,
          class_name: c.name,
          event_plan_name: c.event_plan.name,
          access_type: c.event_plan.access_type,
          max_visitor: c.event_plan.max_visitor,
          instructor_name: c.instructor.name,
          instructor_email: c.instructor.email,
          class_date: c.class_date,
          start_time: c.start_time,
          end_time: c.end_time,
          class_type: c.class_type,
          total_attendances: c.attendances.length,
          checked_in: checkedInCount,
          booked: bookedCount,
          cancelled: cancelledCount,
          total_purchases: c.classPurchases.length,
          purchase_revenue: totalRevenue,
          total_manual_checkin: c.total_manual_checkin,
          notes: c.notes
        };
      });

      // Filter by search if provided
      if (search && search.trim() !== '') {
        const searchLower = search.toLowerCase();
        formattedData = formattedData.filter(item =>
          (item.class_name && item.class_name.toLowerCase().includes(searchLower)) ||
          (item.event_plan_name && item.event_plan_name.toLowerCase().includes(searchLower)) ||
          (item.instructor_name && item.instructor_name.toLowerCase().includes(searchLower)) ||
          (item.instructor_email && item.instructor_email.toLowerCase().includes(searchLower)) ||
          (item.class_type && item.class_type.toLowerCase().includes(searchLower))
        );
      }

      // Simple pagination
      const pageNum = Number(page);
      const limitNum = Number(limit);
      const startIndex = (pageNum - 1) * limitNum;
      const endIndex = startIndex + limitNum;
      const paginatedData = formattedData.slice(startIndex, endIndex);

      res.json({
        success: true,
        message: 'Class data fetched successfully',
        data: {
          data: paginatedData,
          pagination: {
            total: formattedData.length,
            page: pageNum,
            limit: limitNum,
            total_pages: Math.ceil(formattedData.length / limitNum)
          }
        }
      });
    } catch (error) {
      console.error('Error getting class data:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get class data',
        error: error.message
      });
    }
  },

  // Get Class Summary (JSON)
  async getSummary(req, res) {
    try {
      const { start_date, end_date } = req.query;

      const summary = await classReportRepository.getClassSummary({
        start_date,
        end_date
      });

      res.json({
        success: true,
        data: summary
      });
    } catch (error) {
      console.error('Error getting class summary:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get class summary',
        error: error.message
      });
    }
  },

  // Export Classes to CSV
  async exportClassesCSV(req, res) {
    try {
      const { start_date, end_date, event_plan_id, instructor_id, class_type } = req.query;

      const classes = await classReportRepository.getClasses({
        start_date,
        end_date,
        event_plan_id,
        instructor_id,
        class_type
      });

      const csvData = classes.map(c => {
        const checkedInCount = c.attendances.filter(a => a.status === 'checked_in').length;
        const bookedCount = c.attendances.filter(a => a.status === 'booked').length;
        const cancelledCount = c.attendances.filter(a => a.status === 'cancelled').length;
        const totalRevenue = c.classPurchases.reduce((sum, p) => sum + p.price, 0);

        return {
          class_id: c.id,
          class_name: c.name,
          event_plan_name: c.event_plan.name,
          access_type: c.event_plan.access_type,
          max_visitor: c.event_plan.max_visitor,
          instructor_name: c.instructor.name,
          instructor_email: c.instructor.email,
          class_date: formatToWIB(c.class_date),
          start_time: formatToWIB(c.start_time),
          end_time: formatToWIB(c.end_time),
          class_type: c.class_type,
          total_attendances: c.attendances.length,
          checked_in: checkedInCount,
          booked: bookedCount,
          cancelled: cancelledCount,
          total_purchases: c.classPurchases.length,
          purchase_revenue: totalRevenue,
          total_manual_checkin: c.total_manual_checkin,
          notes: c.notes
        };
      });

      const fields = ['class_id', 'class_name', 'event_plan_name', 'access_type', 'max_visitor', 'instructor_name', 'instructor_email', 'class_date', 'start_time', 'end_time', 'class_type', 'total_attendances', 'checked_in', 'booked', 'cancelled', 'total_purchases', 'purchase_revenue', 'total_manual_checkin', 'notes'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      res.header('Content-Type', 'text/csv');
      res.attachment(`classes_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting classes CSV:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export classes',
        error: error.message
      });
    }
  },

  // Export Classes to Excel
  async exportClassesExcel(req, res) {
    try {
      const { start_date, end_date, event_plan_id, instructor_id, class_type } = req.query;

      const classes = await classReportRepository.getClasses({
        start_date,
        end_date,
        event_plan_id,
        instructor_id,
        class_type
      });

      const excelData = classes.map(c => {
        const checkedInCount = c.attendances.filter(a => a.status === 'checked_in').length;
        const bookedCount = c.attendances.filter(a => a.status === 'booked').length;
        const cancelledCount = c.attendances.filter(a => a.status === 'cancelled').length;
        const totalRevenue = c.classPurchases.reduce((sum, p) => sum + p.price, 0);

        return {
          'Class ID': c.id,
          'Class Name': c.name,
          'Event Plan': c.event_plan.name,
          'Access Type': c.event_plan.access_type,
          'Max Visitor': c.event_plan.max_visitor,
          'Instructor': c.instructor.name,
          'Instructor Email': c.instructor.email,
          'Class Date': formatToWIB(c.class_date),
          'Start Time': formatToWIB(c.start_time),
          'End Time': formatToWIB(c.end_time),
          'Class Type': c.class_type,
          'Total Attendances': c.attendances.length,
          'Checked In': checkedInCount,
          'Booked': bookedCount,
          'Cancelled': cancelledCount,
          'Total Purchases': c.classPurchases.length,
          'Purchase Revenue': totalRevenue,
          'Manual Checkin': c.total_manual_checkin,
          'Notes': c.notes
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Classes');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`classes_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting classes Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export classes',
        error: error.message
      });
    }
  },

  // Export Class Attendance to CSV
  async exportAttendanceCSV(req, res) {
    try {
      const { start_date, end_date, class_id, member_id, status } = req.query;

      const attendance = await classReportRepository.getClassAttendance({
        start_date,
        end_date,
        class_id,
        member_id,
        status
      });

      const csvData = attendance.map(a => ({
        attendance_id: a.id,
        member_name: a.member.name,
        member_email: a.member.email,
        member_phone: a.member.phone,
        member_qr: a.member.qr_code,
        class_name: a.class.name,
        event_plan: a.class.event_plan.name,
        access_type: a.class.event_plan.access_type,
        instructor_name: a.class.instructor.name,
        instructor_email: a.class.instructor.email,
        class_date: formatToWIB(a.class.class_date),
        start_time: formatToWIB(a.class.start_time),
        status: a.status,
        checked_in_at: formatToWIB(a.checked_in_at),
        created_at: formatToWIB(a.created_at)
      }));

      const fields = ['attendance_id', 'member_name', 'member_email', 'member_phone', 'member_qr', 'class_name', 'event_plan', 'access_type', 'instructor_name', 'instructor_email', 'class_date', 'start_time', 'status', 'checked_in_at', 'created_at'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      res.header('Content-Type', 'text/csv');
      res.attachment(`class_attendance_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting class attendance CSV:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export class attendance',
        error: error.message
      });
    }
  },

  // Export Class Attendance to Excel
  async exportAttendanceExcel(req, res) {
    try {
      const { start_date, end_date, class_id, member_id, status } = req.query;

      const attendance = await classReportRepository.getClassAttendance({
        start_date,
        end_date,
        class_id,
        member_id,
        status
      });

      const excelData = attendance.map(a => ({
        'Attendance ID': a.id,
        'Member Name': a.member.name,
        'Member Email': a.member.email,
        'Member Phone': a.member.phone,
        'Member QR': a.member.qr_code,
        'Class Name': a.class.name,
        'Event Plan': a.class.event_plan.name,
        'Access Type': a.class.event_plan.access_type,
        'Instructor': a.class.instructor.name,
        'Instructor Email': a.class.instructor.email,
        'Class Date': formatToWIB(a.class.class_date),
        'Start Time': formatToWIB(a.class.start_time),
        'Status': a.status,
        'Checked In At': formatToWIB(a.checked_in_at),
        'Created At': formatToWIB(a.created_at)
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Class Attendance');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`class_attendance_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting class attendance Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export class attendance',
        error: error.message
      });
    }
  },

  // Export Class Purchases to CSV
  async exportPurchasesCSV(req, res) {
    try {
      const { start_date, end_date, user_id, class_id } = req.query;

      const purchases = await classReportRepository.getClassPurchases({
        start_date,
        end_date,
        user_id,
        class_id
      });

      const csvData = purchases.map(p => ({
        purchase_id: p.id,
        user_name: p.user.name,
        user_email: p.user.email,
        user_phone: p.user.phone,
        user_qr: p.user.qr_code,
        class_name: p.class.name,
        event_plan: p.class.event_plan.name,
        access_type: p.class.event_plan.access_type,
        instructor_name: p.class.instructor.name,
        class_date: formatToWIB(p.class.class_date),
        price: p.price,
        purchase_date: formatToWIB(p.purchase_date),
        created_at: formatToWIB(p.created_at)
      }));

      const fields = ['purchase_id', 'user_name', 'user_email', 'user_phone', 'user_qr', 'class_name', 'event_plan', 'access_type', 'instructor_name', 'class_date', 'price', 'purchase_date', 'created_at'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      res.header('Content-Type', 'text/csv');
      res.attachment(`class_purchases_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting class purchases CSV:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export class purchases',
        error: error.message
      });
    }
  },

  // Export Class Purchases to Excel
  async exportPurchasesExcel(req, res) {
    try {
      const { start_date, end_date, user_id, class_id } = req.query;

      const purchases = await classReportRepository.getClassPurchases({
        start_date,
        end_date,
        user_id,
        class_id
      });

      const excelData = purchases.map(p => ({
        'Purchase ID': p.id,
        'User Name': p.user.name,
        'User Email': p.user.email,
        'User Phone': p.user.phone,
        'User QR': p.user.qr_code,
        'Class Name': p.class.name,
        'Event Plan': p.class.event_plan.name,
        'Access Type': p.class.event_plan.access_type,
        'Instructor': p.class.instructor.name,
        'Class Date': formatToWIB(p.class.class_date),
        'Price': p.price,
        'Purchase Date': formatToWIB(p.purchase_date),
        'Created At': formatToWIB(p.created_at)
      }));

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Class Purchases');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`class_purchases_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting class purchases Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export class purchases',
        error: error.message
      });
    }
  },

  // Export Event Plans to CSV
  async exportEventPlansCSV(req, res) {
    try {
      const { start_date, end_date, access_type, is_active } = req.query;

      const eventPlans = await classReportRepository.getEventPlans({
        start_date,
        end_date,
        access_type,
        is_active
      });

      const csvData = eventPlans.map(ep => {
        const totalClasses = ep.classes.length;
        const totalAttendances = ep.classes.reduce((sum, c) => sum + c.attendances.length, 0);
        const checkedInCount = ep.classes.reduce((sum, c) => 
          sum + c.attendances.filter(a => a.status === 'checked_in').length, 0);

        return {
          event_plan_id: ep.id,
          event_plan_name: ep.name,
          access_type: ep.access_type,
          max_visitor: ep.max_visitor,
          minutes_per_session: ep.minutes_per_session,
          unlimited_monthly: ep.unlimited_monthly_session,
          monthly_limit: ep.monthly_limit,
          unlimited_daily: ep.unlimited_daily_session,
          daily_limit: ep.daily_limit,
          is_active: ep.is_active,
          total_classes: totalClasses,
          total_attendances: totalAttendances,
          total_checked_in: checkedInCount,
          average_attendance_per_class: totalClasses > 0 ? (totalAttendances / totalClasses).toFixed(2) : 0,
          description: ep.description
        };
      });

      const fields = ['event_plan_id', 'event_plan_name', 'access_type', 'max_visitor', 'minutes_per_session', 'unlimited_monthly', 'monthly_limit', 'unlimited_daily', 'daily_limit', 'is_active', 'total_classes', 'total_attendances', 'total_checked_in', 'average_attendance_per_class', 'description'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      res.header('Content-Type', 'text/csv');
      res.attachment(`event_plans_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting event plans CSV:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export event plans',
        error: error.message
      });
    }
  },

  // Export Event Plans to Excel
  async exportEventPlansExcel(req, res) {
    try {
      const { start_date, end_date, access_type, is_active } = req.query;

      const eventPlans = await classReportRepository.getEventPlans({
        start_date,
        end_date,
        access_type,
        is_active
      });

      const excelData = eventPlans.map(ep => {
        const totalClasses = ep.classes.length;
        const totalAttendances = ep.classes.reduce((sum, c) => sum + c.attendances.length, 0);
        const checkedInCount = ep.classes.reduce((sum, c) => 
          sum + c.attendances.filter(a => a.status === 'checked_in').length, 0);

        return {
          'Event Plan ID': ep.id,
          'Event Plan Name': ep.name,
          'Access Type': ep.access_type,
          'Max Visitor': ep.max_visitor,
          'Minutes Per Session': ep.minutes_per_session,
          'Unlimited Monthly': ep.unlimited_monthly_session,
          'Monthly Limit': ep.monthly_limit,
          'Unlimited Daily': ep.unlimited_daily_session,
          'Daily Limit': ep.daily_limit,
          'Is Active': ep.is_active,
          'Total Classes': totalClasses,
          'Total Attendances': totalAttendances,
          'Total Checked In': checkedInCount,
          'Avg Attendance Per Class': totalClasses > 0 ? (totalAttendances / totalClasses).toFixed(2) : 0,
          'Description': ep.description
        };
      });

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Event Plans');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`event_plans_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting event plans Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export event plans',
        error: error.message
      });
    }
  },

  // Export Instructor Performance to CSV
  async exportInstructorPerformanceCSV(req, res) {
    try {
      const { start_date, end_date, instructor_id } = req.query;

      const performance = await classReportRepository.getInstructorPerformance({
        start_date,
        end_date,
        instructor_id
      });

      const csvData = [];
      
      performance.forEach(p => {
        p.event_breakdown.forEach(eb => {
          csvData.push({
            instructor_id: p.instructor_id,
            instructor_name: p.instructor_name,
            instructor_email: p.instructor_email,
            total_classes: p.total_classes,
            total_attendees: p.total_attendees,
            average_attendees_per_class: p.average_attendees_per_class,
            event_name: eb.event_name,
            event_classes: eb.classes,
            event_attendees: eb.attendees
          });
        });
      });

      const fields = ['instructor_id', 'instructor_name', 'instructor_email', 'total_classes', 'total_attendees', 'average_attendees_per_class', 'event_name', 'event_classes', 'event_attendees'];
      const parser = new Parser({ fields });
      const csv = parser.parse(csvData);

      res.header('Content-Type', 'text/csv');
      res.attachment(`instructor_performance_${new Date().getTime()}.csv`);
      res.send(csv);
    } catch (error) {
      console.error('Error exporting instructor performance CSV:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export instructor performance',
        error: error.message
      });
    }
  },

  // Export Instructor Performance to Excel
  async exportInstructorPerformanceExcel(req, res) {
    try {
      const { start_date, end_date, instructor_id } = req.query;

      const performance = await classReportRepository.getInstructorPerformance({
        start_date,
        end_date,
        instructor_id
      });

      const excelData = [];
      
      performance.forEach(p => {
        p.event_breakdown.forEach(eb => {
          excelData.push({
            'Instructor ID': p.instructor_id,
            'Instructor Name': p.instructor_name,
            'Instructor Email': p.instructor_email,
            'Total Classes': p.total_classes,
            'Total Attendees': p.total_attendees,
            'Avg Attendees/Class': p.average_attendees_per_class,
            'Event Name': eb.event_name,
            'Event Classes': eb.classes,
            'Event Attendees': eb.attendees
          });
        });
      });

      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Instructor Performance');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.attachment(`instructor_performance_${new Date().getTime()}.xlsx`);
      res.send(buffer);
    } catch (error) {
      console.error('Error exporting instructor performance Excel:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to export instructor performance',
        error: error.message
      });
    }
  }
};
