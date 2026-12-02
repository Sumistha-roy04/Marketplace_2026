import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Require valid JWT token in Authorization header
export const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    const error = new Error('Authorization token is required');
    error.status = 401;
    return next(error);
  }

  const JWT_SECRET = process.env.JWT_SECRET;
  if (!JWT_SECRET) {
    const error = new Error('Server configuration error: JWT_SECRET not set');
    error.status = 500;
    return next(error);
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    const error = new Error(
      err.name === 'TokenExpiredError'
        ? 'Token has expired'
        : 'Invalid authorization token'
    );
    error.status = 401;
    next(error);
  }
};

// Optional JWT verification - proceeds even without valid token
export const optionalAuth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  const JWT_SECRET = process.env.JWT_SECRET;

  if (token && JWT_SECRET) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.userId = decoded.userId;
    } catch {
      // Silent fail - allow request to proceed without user context
    }
  }

  next();
};

// Allow the request only if the logged-in user has the admin role.
// Must run after authMiddleware. The role is read from the database,
// not from the token, so demoting a user takes effect immediately.
export const requireAdmin = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('role isActive');
    if (!user || user.role !== 'admin' || user.isActive === false) {
      const error = new Error('Admin access required');
      error.status = 403;
      return next(error);
    }
    next();
  } catch (err) {
    next(err);
  }
};
