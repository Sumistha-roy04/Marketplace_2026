import express from 'express';
import rateLimit from 'express-rate-limit';
import { getAIStatus, searchIntent } from '../controllers/aiController.js';

const router = express.Router();

// Smart search is public, so limit it per IP to keep AI costs predictable
const searchLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.AI_SEARCH_RATE_LIMIT) || 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many smart searches. Showing normal results instead.' },
});

router.get('/status', getAIStatus);
router.post('/search-intent', searchLimiter, searchIntent);

export default router;
