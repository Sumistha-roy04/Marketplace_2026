import express from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware } from '../middleware/auth.js';
import { draftListing, getAIStatus } from '../controllers/aiController.js';

const router = express.Router();

// AI calls cost money, so each account gets a small hourly allowance
const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.AI_RATE_LIMIT) || 20,
  keyGenerator: (req) => req.userId,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'AI limit reached for this hour. Please try again later.' },
});

router.get('/status', getAIStatus);
// Photos are sent as base64, so this route accepts a larger body than the rest of the API
router.post('/listing-draft', express.json({ limit: '6mb' }), authMiddleware, aiLimiter, draftListing);

export default router;
