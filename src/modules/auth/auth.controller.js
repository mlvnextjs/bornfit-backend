import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authRepository } from './auth.repository.js';

export const authController = {
  login: async (req, res) => {
    try {
  const { email, password, latitude, longitude } = req.body;

      // Check user by email
      const user = await authRepository.findByEmail(email);
      if (!user) return res.status(404).json({ message: 'User not found' });

      // Only admin is allowed to login
      if (user.role !== 'admin' && user.role !== 'opscan') {
        return res.status(403).json({ message: 'Only admin & opscan can login' });
      }

      // Verify password
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ message: 'Incorrect password' });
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

      res.json({
        message: 'Login successful',
        token,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          latitude: updatedUser.latitude,
          longitude: updatedUser.longitude,
        },
      });
    } catch (error) {
      res.status(500).json({ message: error.message });
    }
  },
};
