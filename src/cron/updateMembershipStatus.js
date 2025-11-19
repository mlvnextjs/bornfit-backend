import { fileURLToPath } from 'url';
import prisma from '../config/database.js';

export async function updateMembershipStatusCron() {
  const now = new Date();
  const memberships = await prisma.membership.findMany();
  for (const membership of memberships) {
    let status = 'active';
    let is_active = true;
    if (membership.end_date && new Date(membership.end_date) < now) {
      status = 'expired';
      is_active = false;
    } else if (membership.start_date && new Date(membership.start_date) > now) {
      status = 'pending';
      is_active = false;
    }
    if (membership.status !== status || membership.is_active !== is_active) {
      await prisma.membership.update({
        where: { id: membership.id },
        data: { status, is_active },
      });
    }
  }
  return { updated: true };
}

// Untuk manual testing
// const __filename = fileURLToPath(import.meta.url);
// if (process.argv[1] === __filename) {
//   updateMembershipStatusCron().then(res => {
//     console.log('Membership status updated:', res);
//     process.exit(0);
//   });
// }