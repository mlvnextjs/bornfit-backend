import prisma from '../../config/database.js';

export const authRepository = {
  findByEmail: async (email) => {
    return await prisma.user.findFirst({ 
      where: { 
        email,
        is_deleted: false 
      } 
    });
  },

  updateLocation: async (id, latitude, longitude) => {
    return await prisma.user.update({
      where: { id },
      data: { latitude, longitude },
    });
  },
};
