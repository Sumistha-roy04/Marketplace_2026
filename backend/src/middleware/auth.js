import jwt from 'jsonwebtoken';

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
  } catch (error) {
    error.status = error.name === 'TokenExpiredError' ? 401 : 401;
    error.message = error.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid authorization token';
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
    } catch (error) {
      // Silent fail - allow request to proceed without user context
    }
  }
  next();
};
