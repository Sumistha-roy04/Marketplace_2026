// Socket.IO server. Clients log in with their JWT and join a private room
// (`user:<id>`). Messages are sent over REST, where they're validated and saved;
// the socket only pushes new messages and typing indicators to the other person.
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import Conversation from '../models/Conversation.js';

let io = null;

export const userRoom = (userId) => `user:${userId}`;

export function initSocket(httpServer, allowedOrigins) {
  io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const { userId } = jwt.verify(token, process.env.JWT_SECRET);
      socket.data.userId = String(userId);
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId));

    // Forward "is typing" to the other person, only if the sender is in that conversation
    socket.on('typing', async ({ conversationId } = {}) => {
      try {
        const convo = await Conversation.findById(conversationId).select('buyer seller');
        if (!convo) return;
        const me = socket.data.userId;
        const other = String(convo.buyer) === me ? convo.seller : String(convo.seller) === me ? convo.buyer : null;
        if (other) io.to(userRoom(other)).emit('typing', { conversationId: String(convo._id) });
      } catch {
        // ignore bad ids
      }
    });
  });

  return io;
}

// Send an event to one user's open tabs (no-op in tests or before the server starts)
export function emitToUser(userId, event, payload) {
  if (io) io.to(userRoom(String(userId))).emit(event, payload);
}
