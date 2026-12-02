import express from 'express';
import rateLimit from 'express-rate-limit';
import { startConversation, listConversations, getMessages, sendMessage, markRead } from '../controllers/chatController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

// Keep one account from flooding someone's inbox
const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.CHAT_RATE_LIMIT) || 30,
  keyGenerator: (req) => req.userId,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many messages. Please wait a moment.' },
});

router.use(authMiddleware);

router.get('/', listConversations);
router.post('/', startConversation);
router.get('/:id/messages', getMessages);
router.post('/:id/messages', messageLimiter, sendMessage);
router.post('/:id/read', markRead);

export default router;
