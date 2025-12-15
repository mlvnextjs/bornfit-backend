import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Start seeding ...');

  // Clean up database in order of dependencies
  await prisma.transaction.deleteMany({});
  await prisma.checkinPTSession.deleteMany({});
  await prisma.checkin.deleteMany({});
  await prisma.pTSessionBooking.deleteMany({});
  await prisma.personalTrainerSession.deleteMany({});
  await prisma.pTSessionPlan.deleteMany({});
  await prisma.classAttendance.deleteMany({});
  await prisma.classPurchase.deleteMany({});
  await prisma.class.deleteMany({});
  await prisma.eventPlan.deleteMany({});
  await prisma.staffSchedule.deleteMany({});
  await prisma.membershipFreeze.deleteMany({});
  await prisma.membershipTransfer.deleteMany({});
  await prisma.membershipCheckinLog.deleteMany({});
  await prisma.membership.deleteMany({});
  await prisma.membershipPlanSchedule.deleteMany({});
  await prisma.membershipPlan.deleteMany({});
  await prisma.user.deleteMany({});
  
  console.log('Old data cleaned.');

  // --- CREATE USERS (30 users) ---
  const password = await bcrypt.hash('1234', 10);
  const users: any = {};

  // 3 Admins
  for (let i = 1; i <= 3; i++) {
    users[`admin${i}`] = await prisma.user.create({
      data: {
        name: `Admin ${i}`,
        email: `admin${i}@gmail.com`,
        password,
        phone: `0812345678${i}`,
        role: 'admin',
        date_of_birth: new Date(`199${i}-0${i}-01`),
        nik_passport: `123456789${i}`,
        emergency_contact_name: `Admin Contact ${i}`,
        emergency_contact_phone: `0812987654${i}`,
      },
    });
  }

  // 5 Trainers
  for (let i = 1; i <= 5; i++) {
    users[`trainer${i}`] = await prisma.user.create({
      data: {
        name: `Trainer ${i}`,
        email: `trainer${i}@gmail.com`,
        password,
        phone: `0891234567${i}`,
        role: 'trainer',
        date_of_birth: new Date(`199${i}-02-15`),
        nik_passport: `891${i}000000`,
        emergency_contact_name: `Trainer Contact ${i}`,
        emergency_contact_phone: `089987654${i}`,
        photo: `/uploads/trainer${i}.jpg`,
      },
    });
  }

  // 5 Instructors
  for (let i = 1; i <= 5; i++) {
    users[`instructor${i}`] = await prisma.user.create({
      data: {
        name: `Instructor ${i}`,
        email: `instructor${i}@gmail.com`,
        password,
        phone: `0823483${i}${i}${i}`,
        role: 'instructor',
        date_of_birth: new Date(`199${i}-03-20`),
        emergency_contact_name: `Instructor Contact ${i}`,
        emergency_contact_phone: `082398765${i}`,
        photo: `/uploads/instructor${i}.jpg`,
      },
    });
  }

  // 17 Members (total 30 users)
  for (let i = 1; i <= 17; i++) {
    const date_year = 199 + i;
    users[`member${i}`] = await prisma.user.create({
      data: {
        name: `Member ${i}`,
        email: `member${i}@gmail.com`,
        password,
        phone: `0811${i}${i}${i}${i}${i}${i}`,
        role: 'member',
        date_of_birth: new Date(`${date_year}-04-05`),
        nik_passport: `333${i}000000`,
        emergency_contact_name: `Emergency ${i}`,
        emergency_contact_phone: `0811999${i}${i}${i}`,
        photo: i % 3 === 0 ? `/uploads/member${i}.jpg` : null,
      },
    });
  }

  console.log('Users created: 30 users');

  // --- CREATE MEMBERSHIP PLANS (26 plans) ---
  const plans: any = {};
  
  // Regular plans
  const regularPlans = [
    { name: 'Trial 1 Day', duration: 1, unit: 'day', price: 0, level: 0 },
    { name: 'Daily Pass', duration: 1, unit: 'day', price: 50000, level: 1 },
    { name: 'Weekly Basic', duration: 7, unit: 'day', price: 150000, level: 2 },
    { name: 'Weekly Plus', duration: 7, unit: 'day', price: 200000, level: 3 },
    { name: 'Silver 1 Month', duration: 1, unit: 'month', price: 300000, level: 4 },
    { name: 'Silver 3 Months', duration: 3, unit: 'month', price: 800000, level: 5 },
    { name: 'Gold 1 Month', duration: 1, unit: 'month', price: 400000, level: 6 },
    { name: 'Gold 3 Months', duration: 3, unit: 'month', price: 1100000, level: 7 },
    { name: 'Gold 6 Months', duration: 6, unit: 'month', price: 2000000, level: 8 },
    { name: 'Platinum 1 Month', duration: 1, unit: 'month', price: 500000, level: 9 },
    { name: 'Platinum 3 Months', duration: 3, unit: 'month', price: 1400000, level: 10 },
    { name: 'Platinum 6 Months', duration: 6, unit: 'month', price: 2700000, level: 11 },
    { name: 'Platinum 12 Months', duration: 12, unit: 'month', price: 5000000, level: 12 },
    { name: 'Diamond 1 Month', duration: 1, unit: 'month', price: 800000, level: 13 },
    { name: 'Diamond 3 Months', duration: 3, unit: 'month', price: 2200000, level: 14 },
    { name: 'Diamond 6 Months', duration: 6, unit: 'month', price: 4200000, level: 15 },
    { name: 'Diamond 12 Months', duration: 12, unit: 'month', price: 8000000, level: 16 },
    { name: 'VIP Monthly', duration: 1, unit: 'month', price: 1000000, level: 17 },
    { name: 'VIP Quarterly', duration: 3, unit: 'month', price: 2800000, level: 18 },
    { name: 'VIP Half Year', duration: 6, unit: 'month', price: 5300000, level: 19 },
    { name: 'VIP Annual', duration: 12, unit: 'month', price: 10000000, level: 20 },
    { name: 'Corporate Basic', duration: 6, unit: 'month', price: 1800000, level: 21 },
    { name: 'Corporate Premium', duration: 12, unit: 'month', price: 3500000, level: 22 },
    { name: 'Student Monthly', duration: 1, unit: 'month', price: 250000, level: 23 },
    { name: 'Student Semester', duration: 6, unit: 'month', price: 1400000, level: 24 },
    { name: 'Family Package', duration: 12, unit: 'month', price: 12000000, level: 25 },
  ];

  for (let i = 0; i < regularPlans.length; i++) {
    const plan = regularPlans[i];
    plans[`plan${i + 1}`] = await prisma.membershipPlan.create({
      data: {
        name: plan.name,
        duration_value: plan.duration,
        duration_unit: plan.unit,
        price: plan.price,
        category: 'REGULAR',
        loyalty_point: plan.level * 10,
        description: `${plan.name} membership package`,
        access_type: 'ALL',
        class_access_type: 'ALL',
        allow_unlimited_session: true,
        always_available: true,
        level: plan.level,
      },
    });
  }

  console.log('Membership Plans created: 26 plans');

  // --- CREATE MEMBERSHIP PLAN SCHEDULES (26 schedules) ---
  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  for (let i = 0; i < 26; i++) {
    await prisma.membershipPlanSchedule.create({
      data: {
        membership_plan_id: plans[`plan${(i % 26) + 1}`].id,
        day_of_week: daysOfWeek[i % 7],
        start_time: `${String(6 + (i % 12)).padStart(2, '0')}:00`,
        end_time: `${String(18 + (i % 6)).padStart(2, '0')}:00`,
      },
    });
  }
  console.log('Membership Plan Schedules created: 26 schedules');

  // --- CREATE MEMBERSHIPS (30 memberships) ---
  const memberships: any = {};
  const salesTypes = ['new', 'renewal', 'upgrade'];
  const statuses = ['active', 'expired', 'pending'];

  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const planKey = `plan${(i % 26) + 1}`;
    const trainerKey = `trainer${(i % 5) + 1}`;
    
    const startDate = new Date('2025-01-01');
    startDate.setDate(startDate.getDate() + (i * 10));
    
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + (i % 12) + 1);

    memberships[`membership${i}`] = await prisma.membership.create({
      data: {
        user_id: users[memberKey].id,
        membership_plan_id: plans[planKey].id,
        referral_user_staff_id: users[trainerKey].id,
        start_date: startDate,
        end_date: endDate,
        sales_type: salesTypes[i % 3],
        final_price: plans[planKey].price,
        status: i <= 20 ? 'active' : statuses[(i - 20) % 3],
        is_active: i <= 25,
        discount_amount: i % 5 === 0 ? 50000 : 0,
      },
    });
  }

  console.log('Memberships created: 30 memberships');

  // --- CREATE MEMBERSHIP CHECKIN LOGS (30 logs) ---
  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const checkinDate = new Date('2025-11-01');
    checkinDate.setDate(checkinDate.getDate() + i);

    // Guard: ensure both user and membership exist before creating log
    if (users[memberKey] && memberships && memberships[`membership${i}`]) {
      await prisma.membershipCheckinLog.create({
        data: {
          user_id: users[memberKey].id,
          membership_id: memberships[`membership${i}`].id,
          checkin_time: checkinDate,
          latitude: -6.1833216 + (i * 0.001),
          longitude: 106.8269568 + (i * 0.001),
        },
      });
    } else {
      console.warn(`Skipping membershipCheckinLog for i=${i}: missing user or membership`);
    }
  }
  console.log('Membership Checkin Logs created: 30 logs');

  // --- CREATE CHECKINS (30 checkins) ---
  for (let i = 1; i <= 30; i++) {
    const userKey = i <= 17 ? `member${i}` : `trainer${i - 17}`;
    const checkinDate = new Date('2025-11-15');
    checkinDate.setHours(8 + (i % 12), i % 60);
    
    if (users[userKey]) {
      await prisma.checkin.create({
        data: {
          user_id: users[userKey].id,
          checkin_time: checkinDate,
          latitude: -6.1833216 + (i * 0.0005),
          longitude: 106.8269568 + (i * 0.0005),
        },
      });
    } else {
      console.warn(`Skipping checkin creation for i=${i}: missing user ${userKey}`);
    }
  }
  console.log('Checkins created: 30 checkins');

  // --- CREATE PT SESSION PLANS (26 plans) ---
  const ptPlans: any = {};
  const ptPlanConfigs = [
    { name: 'PT 1 Session', duration: 1, unit: 'day', sessions: 1, price: 350000 },
    { name: 'PT 2 Sessions', duration: 7, unit: 'day', sessions: 2, price: 650000 },
    { name: 'PT 3 Sessions', duration: 14, unit: 'day', sessions: 3, price: 950000 },
    { name: 'PT 5 Sessions', duration: 30, unit: 'day', sessions: 5, price: 1500000 },
    { name: 'PT 8 Sessions', duration: 45, unit: 'day', sessions: 8, price: 2200000 },
    { name: 'PT 10 Sessions', duration: 60, unit: 'day', sessions: 10, price: 2700000 },
    { name: 'PT 12 Sessions', duration: 60, unit: 'day', sessions: 12, price: 3100000 },
    { name: 'PT 15 Sessions', duration: 90, unit: 'day', sessions: 15, price: 3800000 },
    { name: 'PT 20 Sessions', duration: 90, unit: 'day', sessions: 20, price: 4800000 },
    { name: 'PT Monthly Basic', duration: 1, unit: 'month', sessions: 8, price: 2400000 },
    { name: 'PT Monthly Plus', duration: 1, unit: 'month', sessions: 12, price: 3500000 },
    { name: 'PT Monthly Premium', duration: 1, unit: 'month', sessions: 16, price: 4500000 },
    { name: 'PT Quarterly Basic', duration: 3, unit: 'month', sessions: 24, price: 6500000 },
    { name: 'PT Quarterly Plus', duration: 3, unit: 'month', sessions: 36, price: 9500000 },
    { name: 'PT Half Year Basic', duration: 6, unit: 'month', sessions: 48, price: 12000000 },
    { name: 'PT Half Year Premium', duration: 6, unit: 'month', sessions: 72, price: 17000000 },
    { name: 'PT Annual Basic', duration: 12, unit: 'month', sessions: 96, price: 22000000 },
    { name: 'PT Annual Premium', duration: 12, unit: 'month', sessions: 144, price: 32000000 },
    { name: 'PT VIP Monthly', duration: 1, unit: 'month', sessions: 20, price: 6000000 },
    { name: 'PT VIP Quarterly', duration: 3, unit: 'month', sessions: 60, price: 16000000 },
    { name: 'PT Couple Package', duration: 1, unit: 'month', sessions: 16, price: 5500000 },
    { name: 'PT Group 3 Pack', duration: 1, unit: 'month', sessions: 12, price: 4200000 },
    { name: 'PT Student Package', duration: 1, unit: 'month', sessions: 8, price: 2000000 },
    { name: 'PT Trial 1 Session', duration: 1, unit: 'day', sessions: 1, price: 0 },
    { name: 'PT Weekend Package', duration: 1, unit: 'month', sessions: 8, price: 2600000 },
    { name: 'PT Express Package', duration: 14, unit: 'day', sessions: 6, price: 1900000 },
  ];

  for (let i = 0; i < ptPlanConfigs.length; i++) {
    const config = ptPlanConfigs[i];
    ptPlans[`ptPlan${i + 1}`] = await prisma.pTSessionPlan.create({
      data: {
        name: config.name,
        duration_value: config.duration,
        duration_unit: config.unit,
        max_session: config.sessions,
        price: config.price,
        minutes_per_session: 60,
        description: `${config.name} package with ${config.sessions} sessions`,
      },
    });
  }

  console.log('PT Session Plans created: 26 plans');

  // --- CREATE PERSONAL TRAINER SESSIONS (30 sessions) ---
  const ptSessions: any = {};
  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const trainerKey = `trainer${(i % 5) + 1}`;
    const ptPlanKey = `ptPlan${(i % 26) + 1}`;
    
    const startDate = new Date('2025-11-01');
    startDate.setDate(startDate.getDate() + i);
    
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 60);

    ptSessions[`ptSession${i}`] = await prisma.personalTrainerSession.create({
      data: {
        pt_session_plan_id: ptPlans[ptPlanKey].id,
        user_member_id: users[memberKey].id,
        user_pt_id: users[trainerKey].id,
        start_date: startDate,
        end_date: endDate,
        status: i <= 25 ? 'active' : 'expired',
        name: `${ptPlans[ptPlanKey].name} - ${users[trainerKey].name}`,
        remaining_session: ptPlans[ptPlanKey].max_session - (i % 5),
      },
    });
  }

  console.log('Personal Trainer Sessions created: 30 sessions');

  // --- CREATE PT SESSION BOOKINGS (30 bookings) ---
  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const bookingTime = new Date('2025-11-20');
    bookingTime.setDate(bookingTime.getDate() + i);
    bookingTime.setHours(8 + (i % 10), 0, 0);
    
    const statuses = ['booked', 'completed', 'cancelled'];
    
    await prisma.pTSessionBooking.create({
      data: {
        user_member_id: users[memberKey].id,
        pt_session_plan_id: ptPlans[`ptPlan${(i % 26) + 1}`].id,
        personal_trainer_session_id: ptSessions[`ptSession${i}`].id,
        booking_time: bookingTime,
        status: statuses[i % 3],
      },
    });
  }

  console.log('PT Session Bookings created: 30 bookings');

  // --- CREATE CHECKIN PT SESSIONS (26 checkins) ---
  for (let i = 1; i <= 26; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const checkinTime = new Date('2025-11-25');
    checkinTime.setDate(checkinTime.getDate() + i);
    checkinTime.setHours(9 + (i % 8), 0, 0);
    
    await prisma.checkinPTSession.create({
      data: {
        user_id: users[memberKey].id,
        ptsession_id: ptSessions[`ptSession${i}`].id,
        checkin_time: checkinTime,
        latitude: -6.1833216 + (i * 0.0008),
        longitude: 106.8269568 + (i * 0.0008),
      },
    });
  }

  console.log('Checkin PT Sessions created: 26 checkins');

  // --- CREATE EVENT PLANS (26 plans) ---
  const eventPlans: any = {};
  const eventPlanConfigs = [
    { name: 'Zumba', maxVisitor: 20, minutes: 45, type: 'Regular' },
    { name: 'Yoga', maxVisitor: 15, minutes: 60, type: 'Regular' },
    { name: 'Pilates', maxVisitor: 12, minutes: 60, type: 'Premium' },
    { name: 'Kickboxing', maxVisitor: 18, minutes: 60, type: 'Regular' },
    { name: 'Spin Class', maxVisitor: 20, minutes: 45, type: 'Regular' },
    { name: 'HIIT Training', maxVisitor: 15, minutes: 45, type: 'Regular' },
    { name: 'Boxing', maxVisitor: 12, minutes: 60, type: 'Premium' },
    { name: 'CrossFit', maxVisitor: 15, minutes: 60, type: 'Premium' },
    { name: 'Aerobics', maxVisitor: 25, minutes: 45, type: 'Regular' },
    { name: 'Dance Fitness', maxVisitor: 20, minutes: 45, type: 'Regular' },
    { name: 'Body Combat', maxVisitor: 18, minutes: 60, type: 'Regular' },
    { name: 'Body Pump', maxVisitor: 20, minutes: 60, type: 'Regular' },
    { name: 'TRX Training', maxVisitor: 10, minutes: 45, type: 'Premium' },
    { name: 'Functional Training', maxVisitor: 15, minutes: 60, type: 'Premium' },
    { name: 'Stretching Class', maxVisitor: 20, minutes: 30, type: 'Regular' },
    { name: 'Core Strength', maxVisitor: 15, minutes: 45, type: 'Regular' },
    { name: 'Meditation', maxVisitor: 25, minutes: 30, type: 'Regular' },
    { name: 'Hot Yoga', maxVisitor: 12, minutes: 75, type: 'Premium' },
    { name: 'Barre Class', maxVisitor: 15, minutes: 60, type: 'Premium' },
    { name: 'Aqua Aerobics', maxVisitor: 20, minutes: 45, type: 'Regular' },
    { name: 'Martial Arts', maxVisitor: 15, minutes: 60, type: 'Premium' },
    { name: 'Bootcamp', maxVisitor: 18, minutes: 60, type: 'Regular' },
    { name: 'Cardio Blast', maxVisitor: 20, minutes: 45, type: 'Regular' },
    { name: 'Power Yoga', maxVisitor: 15, minutes: 60, type: 'Premium' },
    { name: 'Strength Training', maxVisitor: 15, minutes: 60, type: 'Regular' },
    { name: 'Mobility Class', maxVisitor: 12, minutes: 45, type: 'Regular' },
  ];

  for (let i = 0; i < eventPlanConfigs.length; i++) {
    const config = eventPlanConfigs[i];
    eventPlans[`event${i + 1}`] = await prisma.eventPlan.create({
      data: {
        name: config.name,
        access_type: config.type,
        max_visitor: config.maxVisitor,
        minutes_per_session: config.minutes,
        description: `${config.name} class for ${config.type} members`,
        unlimited_monthly_session: true,
        monthly_limit: 999999,
        unlimited_daily_session: true,
        daily_limit: 999999,
        is_active: true,
      },
    });
  }

  console.log('Event Plans created: 26 plans');

  // --- CREATE CLASSES (30 classes) ---
  const classes: any = {};
  const classTypes = ['membership_only', 'free', 'both'];
  
  for (let i = 1; i <= 30; i++) {
    const instructorKey = `instructor${(i % 5) + 1}`;
    const eventKey = `event${(i % 26) + 1}`;
    
    const classDate = new Date('2025-12-01');
    // classDate.setDate(classDate.getDate() + (i % 30));
    
    const startTime = new Date(classDate);
    startTime.setHours(6 + (i % 14), 0, 0);
    
    const endTime = new Date(startTime);
    endTime.setMinutes(endTime.getMinutes() + eventPlans[eventKey].minutes_per_session);

    classes[`class${i}`] = await prisma.class.create({
      data: {
        event_plan_id: eventPlans[eventKey].id,
        instructor_id: users[instructorKey].id,
        name: `${eventPlans[eventKey].name} - ${users[instructorKey].name}`,
        class_date: startTime,
        start_time: startTime,
        end_time: endTime,
        class_type: classTypes[i % 3],
        total_manual_checkin: i % 5,
        notes: `${eventPlans[eventKey].name} session ${i}`,
      },
    });
  }

  console.log('Classes created: 30 classes');

  // --- CREATE CLASS ATTENDANCES (30 attendances) ---
  const attendanceStatuses = ['booked', 'checked_in', 'cancelled'];
  
  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const classKey = `class${i}`;
    const status = attendanceStatuses[i % 3];
    
    const checkedInAt = status === 'checked_in' ? classes[classKey].start_time : null;
    
    await prisma.classAttendance.create({
      data: {
        class_id: classes[classKey].id,
        member_id: users[memberKey].id,
        checked_in_at: checkedInAt,
        status: status,
      },
    });
  }

  console.log('Class Attendances created: 30 attendances');

  // --- CREATE CLASS PURCHASES (26 purchases) ---
  for (let i = 1; i <= 26; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const classKey = `class${i}`;
    
    const purchaseDate = new Date('2025-11-28');
    purchaseDate.setDate(purchaseDate.getDate() + i);
    
    await prisma.classPurchase.create({
      data: {
        user_id: users[memberKey].id,
        class_id: classes[classKey].id,
        purchase_date: purchaseDate,
        price: 50000 + (i * 1000),
      },
    });
  }

  console.log('Class Purchases created: 26 purchases');

  // --- CREATE STAFF SCHEDULES (30 schedules) ---
  // const scheduleTypes = ['class', 'pt_session', 'available', 'unavailable', 'break'];
  const scheduleTypes = ['available', 'unavailable', 'break'];
  const scheduleStatuses = ['scheduled', 'completed', 'cancelled'];
  
  for (let i = 1; i <= 30; i++) {
    const staffKey = i <= 5 ? `trainer${i}` : `instructor${(i % 5) + 1}`;
    const scheduleType = scheduleTypes[i % 5];
    
    const scheduleDate = new Date('2025-12-01');
    scheduleDate.setDate(scheduleDate.getDate() + (i % 30));
    
    const startTime = new Date(scheduleDate);
    startTime.setHours(8 + (i % 10), 0, 0);
    
    const endTime = new Date(startTime);
    endTime.setHours(endTime.getHours() + 2);

    await prisma.staffSchedule.create({
      data: {
        staff_id: users[staffKey].id,
        schedule_date: scheduleDate,
        start_time: startTime,
        end_time: endTime,
        schedule_type: scheduleType,
        related_class_id: scheduleType === 'class' ? classes[`class${(i % 30) + 1}`].id : null,
        related_pt_session_id: scheduleType === 'pt_session' ? ptSessions[`ptSession${(i % 30) + 1}`].id : null,
        title: `${scheduleType} - ${users[staffKey].name}`,
        notes: `Schedule for ${scheduleType}`,
        status: scheduleStatuses[i % 3],
      },
    });
  }

  console.log('Staff Schedules created: 30 schedules');

  // --- CREATE MEMBERSHIP FREEZES (26 freezes) ---
  const freezeStatuses = ['active', 'completed', 'cancelled'];
  
  for (let i = 1; i <= 26; i++) {
    const freezeAt = new Date('2025-11-01');
    freezeAt.setDate(freezeAt.getDate() + i);
    
    const unfreezeAt = new Date(freezeAt);
    unfreezeAt.setDate(unfreezeAt.getDate() + (i % 30) + 7);
    
    await prisma.membershipFreeze.create({
      data: {
        membership_id: memberships[`membership${i}`].id,
        freeze_at: freezeAt,
        unfreeze_at: unfreezeAt,
        fee: 50000 + (i * 10000),
        reason: `Freeze membership for reason ${i}`,
        status: freezeStatuses[i % 3],
      },
    });
  }

  console.log('Membership Freezes created: 26 freezes');

  // --- CREATE MEMBERSHIP TRANSFERS (26 transfers) ---
  const transferStatuses = ['pending', 'completed', 'cancelled'];
  
  for (let i = 1; i <= 26; i++) {
    const fromMemberKey = `member${Math.min(i, 17)}`;
    const toMemberKey = `member${Math.min(i + 1, 17)}`;
    
    const transferDate = new Date('2025-11-15');
    transferDate.setDate(transferDate.getDate() + i);
    
    const status = transferStatuses[i % 3];
    const approvedAt = status === 'completed' ? new Date() : null;
    
    await prisma.membershipTransfer.create({
      data: {
        from_membership_id: memberships[`membership${i}`].id,
        to_membership_id: i <= 25 ? memberships[`membership${i + 1}`].id : null,
        from_user_id: users[fromMemberKey].id,
        to_user_id: users[toMemberKey].id,
        transfer_date: transferDate,
        fee: 100000 + (i * 5000),
        reason: `Transfer membership reason ${i}`,
        status: status,
        approved_by: status === 'completed' ? 'admin1@gmail.com' : null,
        approved_at: approvedAt,
      },
    });
  }

  console.log('Membership Transfers created: 26 transfers');

  // --- CREATE TRANSACTIONS (30 transactions) ---
  const transactionTypes = ['membership', 'pt_session', 'class_purchase'];
  const paymentMethods = ['cash', 'transfer', 'credit_card', 'debit_card', 'e-wallet'];
  const paymentStatuses = ['paid', 'pending', 'cancelled'];
  
  for (let i = 1; i <= 30; i++) {
    const memberKey = `member${Math.min(i, 17)}`;
    const transactionType = transactionTypes[i % 3];
    
    const transactionDate = new Date('2025-11-01');
    transactionDate.setDate(transactionDate.getDate() + i);
    
    let membershipId = null;
    let ptSessionId = null;
    let classPurchaseId = null;
    let itemName = '';
    let unitPrice = 0;
    let ptName = null;
    
    if (transactionType === 'membership') {
      membershipId = memberships[`membership${i}`].id;
      itemName = plans[`plan${(i % 26) + 1}`].name;
      unitPrice = plans[`plan${(i % 26) + 1}`].price;
    } else if (transactionType === 'pt_session') {
      ptSessionId = ptSessions[`ptSession${Math.min(i, 30)}`].id;
      itemName = ptPlans[`ptPlan${(i % 26) + 1}`].name;
      unitPrice = ptPlans[`ptPlan${(i % 26) + 1}`].price;
      ptName = users[`trainer${(i % 5) + 1}`].name;
    } else {
      if (i <= 26) {
        classPurchaseId = (await prisma.classPurchase.findFirst({
          skip: i - 1,
          orderBy: { id: 'asc' }
        }))?.id || null;
        itemName = eventPlans[`event${(i % 26) + 1}`].name;
        unitPrice = 50000 + (i * 1000);
      }
    }
    
    const discountAmount = i % 5 === 0 ? 50000 : 0;
    const subtotal = unitPrice;
    const taxPercent = 11;
    const taxAmount = (subtotal - discountAmount) * (taxPercent / 100);
    const totalAmount = subtotal - discountAmount + taxAmount;
    
    await prisma.transaction.create({
      data: {
        invoice_number: `INV-2025-${String(i).padStart(5, '0')}`,
        transaction_date: transactionDate,
        user_id: users[memberKey].id,
        transaction_type: transactionType,
        membership_id: membershipId,
        pt_session_id: ptSessionId,
        class_purchase_id: classPurchaseId,
        item_name: itemName,
        item_description: `Transaction for ${itemName}`,
        quantity: 1,
        unit_price: unitPrice,
        subtotal: subtotal,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        tax_percent: taxPercent,
        total_amount: totalAmount,
        pt_name: ptName,
        payment_method: paymentMethods[i % 5],
        payment_status: paymentStatuses[i % 3],
        payment_date: paymentStatuses[i % 3] === 'paid' ? transactionDate : null,
        invoice_sent: i % 2 === 0,
        invoice_sent_at: i % 2 === 0 ? transactionDate : null,
        processed_by_name: users.admin1.name,
        processed_by_email: users.admin1.email,
        notes: `Transaction ${i} for ${transactionType}`,
      },
    });
  }

  console.log('Transactions created: 30 transactions');

  console.log('');
  console.log('==============================================');
  console.log('Seeding finished successfully!');
  console.log('==============================================');
  console.log('Summary:');
  console.log('- Users: 30 (3 admins, 5 trainers, 5 instructors, 17 members)');
  console.log('- Membership Plans: 26');
  console.log('- Membership Plan Schedules: 26');
  console.log('- Memberships: 30');
  console.log('- Membership Checkin Logs: 30');
  console.log('- Checkins: 30');
  console.log('- PT Session Plans: 26');
  console.log('- Personal Trainer Sessions: 30');
  console.log('- PT Session Bookings: 30');
  console.log('- Checkin PT Sessions: 26');
  console.log('- Event Plans: 26');
  console.log('- Classes: 30');
  console.log('- Class Attendances: 30');
  console.log('- Class Purchases: 26');
  console.log('- Staff Schedules: 30');
  console.log('- Membership Freezes: 26');
  console.log('- Membership Transfers: 26');
  console.log('- Transactions: 30');
  console.log('==============================================');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });