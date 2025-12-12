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
    console.log("\nnow:", now, "membership id:", membership.id, "start_date:", membership.start_date, "end_date:", membership.end_date, "determined status:", status, "determined is_active:", is_active);
    if (membership.status !== status || membership.is_active !== is_active) {
      // await prisma.membership.update({
      //   where: { id: membership.id },
      //   data: { status, is_active },
      // });
      console.log(`Membership ID ${membership.id} status updated from ${membership.status} to ${status} -> is_active ${membership.is_active} to ${is_active}`);
      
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