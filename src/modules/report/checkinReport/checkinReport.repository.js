import prisma from '../../../config/database.js';

export const checkinReportRepository = {
  // Get all checkins dengan filter untuk report
  async getCheckinReport(filters = {}) {
    const {
      user_id,
      start_date,
      end_date
    } = filters;

    let where = {};

    if (user_id) {
      where.user_id = Number(user_id);
    }

    // Filter by start_date (checkin_time >= start_date)
    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (checkin_time <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const checkins = await prisma.checkin.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true,
            role: true
          }
        }
      },
      orderBy: {
        checkin_time: 'desc'
      }
    });

    return checkins;
  },

  // Get membership checkin logs dengan filter
  async getMembershipCheckinReport(filters = {}) {
    const {
      user_id,
      membership_id,
      start_date,
      end_date
    } = filters;

    let where = {};

    if (user_id) {
      where.user_id = Number(user_id);
    }

    if (membership_id) {
      where.membership_id = Number(membership_id);
    }

    // Filter by start_date
    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const checkins = await prisma.membershipCheckinLog.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        membership: {
          select: {
            id: true,
            status: true,
            start_date: true,
            end_date: true,
            membershipPlan: {
              select: {
                id: true,
                name: true,
                level: true
              }
            }
          }
        }
      },
      orderBy: {
        checkin_time: 'desc'
      }
    });

    return checkins;
  },

  // Get daily attendance summary
  async getDailyAttendanceSummary(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let where = {};

    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const checkins = await prisma.checkin.findMany({
      where,
      select: {
        id: true,
        checkin_time: true,
        user_id: true
      }
    });

    // Group by date
    const dailyData = {};
    checkins.forEach(checkin => {
      const date = new Date(checkin.checkin_time).toLocaleDateString('id-ID');
      if (!dailyData[date]) {
        dailyData[date] = {
          date,
          total_checkins: 0,
          unique_users: new Set()
        };
      }
      dailyData[date].total_checkins++;
      dailyData[date].unique_users.add(checkin.user_id);
    });

    // Convert to array and format
    const result = Object.values(dailyData).map(day => ({
      date: day.date,
      total_checkins: day.total_checkins,
      unique_members: day.unique_users.size
    }));

    return result.sort((a, b) => new Date(a.date) - new Date(b.date));
  },

  // Get peak hours analysis
  async getPeakHoursAnalysis(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let where = {};

    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const checkins = await prisma.checkin.findMany({
      where,
      select: {
        id: true,
        checkin_time: true
      }
    });

    // Group by hour
    const hourlyData = {};
    for (let i = 0; i < 24; i++) {
      hourlyData[i] = 0;
    }

    checkins.forEach(checkin => {
      const hour = new Date(checkin.checkin_time).getHours();
      hourlyData[hour]++;
    });

    // Convert to array
    const result = Object.entries(hourlyData).map(([hour, count]) => ({
      hour: `${hour.padStart(2, '0')}:00`,
      total_checkins: count
    }));

    return result;
  },

  // Get member attendance frequency
  async getMemberAttendanceFrequency(filters = {}) {
    const {
      start_date,
      end_date,
      min_visits = 0
    } = filters;

    let where = {};

    if (start_date) {
      where.checkin_time = {
        ...where.checkin_time,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checkin_time = {
        ...where.checkin_time,
        lte: endDateTime
      };
    }

    const checkins = await prisma.checkin.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        }
      }
    });

    // Group by user_id
    const userFrequency = {};
    checkins.forEach(checkin => {
      const userId = checkin.user_id;
      if (!userFrequency[userId]) {
        userFrequency[userId] = {
          user: checkin.user,
          total_visits: 0,
          first_visit: checkin.checkin_time,
          last_visit: checkin.checkin_time
        };
      }
      userFrequency[userId].total_visits++;
      
      if (new Date(checkin.checkin_time) < new Date(userFrequency[userId].first_visit)) {
        userFrequency[userId].first_visit = checkin.checkin_time;
      }
      if (new Date(checkin.checkin_time) > new Date(userFrequency[userId].last_visit)) {
        userFrequency[userId].last_visit = checkin.checkin_time;
      }
    });

    // Convert to array and filter
    const result = Object.values(userFrequency)
      .filter(item => item.total_visits >= min_visits)
      .map(item => ({
        member_id: item.user.qr_code,
        member_name: item.user.name,
        email: item.user.email,
        phone: item.user.phone,
        total_visits: item.total_visits,
        first_visit: item.first_visit,
        last_visit: item.last_visit
      }))
      .sort((a, b) => b.total_visits - a.total_visits);

    return result;
  },

  // Get inactive members (no checkin for X days)
  async getInactiveMembers(days = 30) {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - days);

    // Get all active memberships
    const activeMembers = await prisma.membership.findMany({
      where: {
        status: 'active',
        is_active: true
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        },
        membershipPlan: {
          select: {
            id: true,
            name: true,
            level: true
          }
        }
      }
    });

    // Get recent checkins for these users
    const userIds = activeMembers.map(m => m.user_id);
    const recentCheckins = await prisma.checkin.findMany({
      where: {
        user_id: {
          in: userIds
        },
        checkin_time: {
          gte: daysAgo
        }
      },
      select: {
        user_id: true,
        checkin_time: true
      }
    });

    // Create set of users who checked in recently
    const activeUserIds = new Set(recentCheckins.map(c => c.user_id));

    // Find users who haven't checked in
    const inactiveMembers = activeMembers
      .filter(m => !activeUserIds.has(m.user_id))
      .map(m => {
        // Find last checkin for this user (if any)
        const lastCheckin = recentCheckins
          .filter(c => c.user_id === m.user_id)
          .sort((a, b) => new Date(b.checkin_time) - new Date(a.checkin_time))[0];

        return {
          member_id: m.user.qr_code,
          member_name: m.user.name,
          email: m.user.email,
          phone: m.user.phone,
          membership_plan: m.membershipPlan.name,
          membership_end_date: m.end_date,
          last_checkin: lastCheckin?.checkin_time || null,
          days_inactive: days
        };
      });

    return inactiveMembers;
  }
};
