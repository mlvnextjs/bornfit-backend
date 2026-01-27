import jwt from 'jsonwebtoken';

export const authenticateJWT = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Token not found' });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(401).json({ message: 'Token is invalid or has expired' });
    req.user = user;
    next();
  });
};

// Admin-only middleware
export const authorizeAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied: admin only' });
  }
  next();
};

// Admin or Finance middleware
export const authorizeAdminOrFinance = (req, res, next) => {
  if (req.user?.role !== 'admin' && req.user?.role !== 'finance') {
    return res.status(403).json({ message: 'Access denied: admin or finance only' });
  }
  next();
};
