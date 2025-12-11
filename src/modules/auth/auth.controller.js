import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authRepository } from './auth.repository.js';
import { success, error, cleanPrismaError } from '../../utils/apiResponse.js';

export const authController = {
  login: async (req, res) => {
    try {
      const { email, password, latitude, longitude } = req.body;

      // Check user by email
      const user = await authRepository.findByEmail(email);
      if (!user) return error(res, 'User not found', null, 404);

      // Only admin is allowed to login
      if (user.role !== 'admin' && user.role !== 'opscan') {
        return error(res, 'Only admin & opscan can login', null, 403);
      }

      // Verify password
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return error(res, 'Incorrect password', null, 401);
      }

      // Create JWT
      const token = jwt.sign(
        { id: user.id, name: user.name, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '2h' }
      );

      // Update user location if provided
      let updatedUser = user;
      if (latitude && longitude) {
        updatedUser = await authRepository.updateLocation(user.id, latitude, longitude);
      }

      return success(res, 'Login successful', {
        token,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          latitude: updatedUser.latitude,
          longitude: updatedUser.longitude,
        }
      });
    } catch (error) {
      return error(res, cleanPrismaError(error), null, 500);
    }
  },
};
