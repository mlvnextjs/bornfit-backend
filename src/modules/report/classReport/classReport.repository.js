import prisma from '../../../config/database.js';

export const classReportRepository = {
  // Get all classes with attendance data
  async getClasses(filters = {}) {
    const {
      start_date,
      end_date,
      event_plan_id,
      instructor_id,
      class_type
    } = filters;

    let where = {};

    if (event_plan_id) {
      where.event_plan_id = Number(event_plan_id);
    }

    if (instructor_id) {
      where.instructor_id = Number(instructor_id);
    }

    if (class_type) {
      where.class_type = class_type;
    }

    // Filter by start_date (class_date >= start_date)
    if (start_date) {
      where.class_date = {
        ...where.class_date,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (class_date <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.class_date = {
        ...where.class_date,
        lte: endDateTime
      };
    }

    const classes = await prisma.class.findMany({
      where,
      include: {
        event_plan: {
          select: {
            id: true,
            name: true,
            access_type: true,
            max_visitor: true,
            minutes_per_session: true
          }
        },
        instructor: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        trainer: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        attendances: {
          select: {
            id: true,
            status: true,
            checked_in_at: true
          }
        },
        classPurchases: {
          select: {
            id: true,
            price: true
          }
        }
      },
      orderBy: {
        class_date: 'desc'
      }
    });

    return classes;
  },

  // Get class attendance details
  async getClassAttendance(filters = {}) {
    const {
      start_date,
      end_date,
      class_id,
      member_id,
      status
    } = filters;

    let where = {};

    if (class_id) {
      where.class_id = Number(class_id);
    }

    if (member_id) {
      where.member_id = Number(member_id);
    }

    if (status) {
      where.status = status;
    }

    // Filter by start_date (checked_in_at >= start_date)
    if (start_date) {
      where.checked_in_at = {
        ...where.checked_in_at,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (checked_in_at <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.checked_in_at = {
        ...where.checked_in_at,
        lte: endDateTime
      };
    }

    const attendance = await prisma.classAttendance.findMany({
      where,
      include: {
        class: {
          include: {
            event_plan: {
              select: {
                id: true,
                name: true,
                access_type: true
              }
            },
            instructor: {
              select: {
                id: true,
                name: true,
                email: true
              }
            },
            trainer: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        },
        member: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            qr_code: true
          }
        }
      },
      orderBy: {
        checked_in_at: 'desc'
      }
    });

    return attendance;
  },

  // Get class purchases
  async getClassPurchases(filters = {}) {
    const {
      start_date,
      end_date,
      user_id,
      class_id
    } = filters;

    let where = {};

    if (user_id) {
      where.user_id = Number(user_id);
    }

    if (class_id) {
      where.class_id = Number(class_id);
    }

    // Filter by start_date (purchase_date >= start_date)
    if (start_date) {
      where.purchase_date = {
        ...where.purchase_date,
        gte: new Date(start_date)
      };
    }

    // Filter by end_date (purchase_date <= end_date)
    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      where.purchase_date = {
        ...where.purchase_date,
        lte: endDateTime
      };
    }

    const purchases = await prisma.classPurchase.findMany({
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
        class: {
          include: {
            event_plan: {
              select: {
                id: true,
                name: true,
                access_type: true
              }
            },
            instructor: {
              select: {
                id: true,
                name: true,
                email: true
              }
            }
          }
        }
      },
      orderBy: {
        purchase_date: 'desc'
      }
    });

    return purchases;
  },

  // Get event plans with class statistics
  async getEventPlans(filters = {}) {
    const {
      start_date,
      end_date,
      access_type,
      is_active
    } = filters;

    let where = {};

    if (access_type) {
      where.access_type = access_type;
    }

    if (is_active !== undefined) {
      where.is_active = is_active === 'true' || is_active === true;
    }

    const eventPlans = await prisma.eventPlan.findMany({
      where,
      include: {
        classes: {
          where: {
            ...(start_date && {
              class_date: {
                gte: new Date(start_date)
              }
            }),
            ...(end_date && {
              class_date: {
                lte: (() => {
                  const endDateTime = new Date(end_date);
                  endDateTime.setHours(23, 59, 59, 999);
                  return endDateTime;
                })()
              }
            })
          },
          include: {
            attendances: {
              select: {
                id: true,
                status: true
              }
            }
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    return eventPlans;
  },

  // Get instructor performance
  async getInstructorPerformance(filters = {}) {
    const {
      start_date,
      end_date,
      instructor_id
    } = filters;

    let classWhere = {};

    if (instructor_id) {
      classWhere.OR = [
        { instructor_id: Number(instructor_id) },
        { trainer_id: Number(instructor_id) }
      ];
    }

    // Filter by dates
    if (start_date) {
      classWhere.class_date = {
        ...classWhere.class_date,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      classWhere.class_date = {
        ...classWhere.class_date,
        lte: endDateTime
      };
    }

    const classes = await prisma.class.findMany({
      where: classWhere,
      include: {
        instructor: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        trainer: {
          select: {
            id: true,
            name: true,
            email: true,
            qr_code: true
          }
        },
        event_plan: {
          select: {
            id: true,
            name: true,
            max_visitor: true
          }
        },
        attendances: {
          where: {
            status: 'checked_in'
          },
          select: {
            id: true
          }
        }
      }
    });

    // Group by instructor or trainer
    const instructorData = {};

    classes.forEach(classItem => {
      const person = classItem.instructor || classItem.trainer;
      const personRole = classItem.instructor ? 'Instructor' : 'Trainer';
      const personId = person.id;

      if (!instructorData[personId]) {
        instructorData[personId] = {
          instructor_id: person.qr_code,
          instructor_name: person.name,
          instructor_email: person.email,
          instructor_role: personRole,
          total_classes: 0,
          total_attendees: 0,
          event_breakdown: {}
        };
      }

      instructorData[personId].total_classes++;
      instructorData[personId].total_attendees += classItem.attendances.length;

      // Track by event plan
      const eventName = classItem.event_plan.name;
      if (!instructorData[personId].event_breakdown[eventName]) {
        instructorData[personId].event_breakdown[eventName] = {
          classes: 0,
          attendees: 0
        };
      }
      instructorData[personId].event_breakdown[eventName].classes++;
      instructorData[personId].event_breakdown[eventName].attendees += classItem.attendances.length;
    });

    // Convert to array and format
    const result = Object.values(instructorData).map(data => ({
      instructor_id: data.instructor_id,
      instructor_name: data.instructor_name,
      instructor_email: data.instructor_email,
      instructor_role: data.instructor_role,
      total_classes: data.total_classes,
      total_attendees: data.total_attendees,
      average_attendees_per_class: data.total_classes > 0 
        ? (data.total_attendees / data.total_classes).toFixed(2) 
        : 0,
      event_breakdown: Object.entries(data.event_breakdown).map(([event, stats]) => ({
        event_name: event,
        classes: stats.classes,
        attendees: stats.attendees
      }))
    }));

    return result.sort((a, b) => b.total_classes - a.total_classes);
  },

  // Get class summary statistics
  async getClassSummary(filters = {}) {
    const {
      start_date,
      end_date
    } = filters;

    let classWhere = {};
    let attendanceWhere = {};
    let purchaseWhere = {};

    // Filter classes by date
    if (start_date) {
      classWhere.class_date = {
        ...classWhere.class_date,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      classWhere.class_date = {
        ...classWhere.class_date,
        lte: endDateTime
      };
    }

    // Filter attendance by checked_in_at date
    if (start_date) {
      attendanceWhere.checked_in_at = {
        ...attendanceWhere.checked_in_at,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      attendanceWhere.checked_in_at = {
        ...attendanceWhere.checked_in_at,
        lte: endDateTime
      };
    }

    // Filter purchases by date
    if (start_date) {
      purchaseWhere.purchase_date = {
        ...purchaseWhere.purchase_date,
        gte: new Date(start_date)
      };
    }

    if (end_date) {
      const endDateTime = new Date(end_date);
      endDateTime.setHours(23, 59, 59, 999);
      purchaseWhere.purchase_date = {
        ...purchaseWhere.purchase_date,
        lte: endDateTime
      };
    }

    // Get total classes
    const totalClasses = await prisma.class.count({
      where: classWhere
    });

    // Get attendance counts by status
    const attendanceCounts = await prisma.classAttendance.groupBy({
      by: ['status'],
      where: attendanceWhere,
      _count: {
        id: true
      }
    });

    // Get total purchases and revenue
    const purchases = await prisma.classPurchase.findMany({
      where: purchaseWhere,
      select: {
        price: true
      }
    });

    const totalRevenue = purchases.reduce((sum, p) => sum + p.price, 0);

    // Get classes by type
    const classesByType = await prisma.class.groupBy({
      by: ['class_type'],
      where: classWhere,
      _count: {
        id: true
      }
    });

    return {
      total_classes: totalClasses,
      attendance_breakdown: attendanceCounts,
      total_attendances: attendanceCounts.reduce((sum, item) => sum + item._count.id, 0),
      total_purchases: purchases.length,
      total_purchase_revenue: totalRevenue,
      class_type_breakdown: classesByType
    };
  }
};
