// Buyer–seller chat. Messages are saved in MongoDB and pushed live over Socket.IO.
import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { emitToUser } from '../realtime/socket.js';

const PAGE_SIZE = 30;
export const MAX_MESSAGE_LENGTH = 1000;

const fail = (message, status = 400) => {
  const error = new Error(message);
  error.status = status;
  throw error;
};

const requireObjectId = (id, what = 'id') => {
  if (!mongoose.Types.ObjectId.isValid(String(id ?? ''))) fail(`Invalid ${what}`);
};

const idOf = (ref) => String(ref?._id ?? ref);

// Which side of the conversation this user is on, or null if they aren't in it
export const roleIn = (conversation, userId) => {
  if (idOf(conversation.buyer) === String(userId)) return 'buyer';
  if (idOf(conversation.seller) === String(userId)) return 'seller';
  return null;
};

export const cleanMessageText = (text) => {
  if (typeof text !== 'string') fail('Message text is required');
  const trimmed = text.trim();
  if (!trimmed) fail('Message cannot be empty');
  if (trimmed.length > MAX_MESSAGE_LENGTH) fail(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
  return trimmed;
};

const formatMessage = (m) => ({
  id: String(m._id),
  conversationId: idOf(m.conversation),
  sender: idOf(m.sender),
  text: m.text,
  createdAt: m.createdAt,
});

const formatConversation = (c, userId) => {
  const role = roleIn(c, userId);
  const other = role === 'buyer' ? c.seller : c.buyer;
  return {
    id: String(c._id),
    role,
    product: c.product?.title
      ? { id: idOf(c.product), title: c.product.title, price: c.product.price, image: c.product.images?.[0]?.url || '', status: c.product.status }
      : null,
    otherUser: other?.name ? { id: idOf(other), name: other.name } : { id: idOf(other), name: 'User' },
    lastMessage: c.lastMessage?.createdAt ? { text: c.lastMessage.text, sender: idOf(c.lastMessage.sender), createdAt: c.lastMessage.createdAt } : null,
    unread: role === 'buyer' ? c.unreadByBuyer : c.unreadBySeller,
    updatedAt: c.updatedAt,
  };
};

const loadConversationFor = async (conversationId, userId) => {
  requireObjectId(conversationId, 'conversation id');
  const convo = await Conversation.findById(conversationId);
  if (!convo) fail('Conversation not found', 404);
  // Same answer for "doesn't exist" and "not yours" so ids can't be probed
  if (!roleIn(convo, userId)) fail('Conversation not found', 404);
  return convo;
};

const populateConversation = (query) =>
  query.populate('product', 'title price images status').populate('buyer', 'name').populate('seller', 'name');

// Open (or reuse) the buyer's conversation about a listing
export const startConversation = asyncHandler(async (req, res) => {
  const { productId } = req.body || {};
  requireObjectId(productId, 'product id');

  const product = await Product.findById(productId).select('seller status');
  if (!product) fail('Product not found', 404);
  if (idOf(product.seller) === req.userId) fail("You can't message yourself about your own listing");

  const convo = await populateConversation(
    Conversation.findOneAndUpdate(
      { product: product._id, buyer: req.userId },
      { $setOnInsert: { product: product._id, buyer: req.userId, seller: product.seller } },
      { new: true, upsert: true }
    )
  );

  res.status(200).json({ success: true, conversation: formatConversation(convo, req.userId) });
});

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await populateConversation(
    Conversation.find({ $or: [{ buyer: req.userId }, { seller: req.userId }] }).sort({ updatedAt: -1 }).limit(100)
  );
  const list = conversations.map((c) => formatConversation(c, req.userId));
  res.json({
    success: true,
    conversations: list,
    unreadTotal: list.reduce((n, c) => n + (c.unread || 0), 0),
  });
});

// Newest 30 messages, or the 30 before `before` (an ISO date) for scrolling up
export const getMessages = asyncHandler(async (req, res) => {
  await loadConversationFor(req.params.id, req.userId);
  const filter = { conversation: req.params.id };
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) fail('before must be a date');
    filter.createdAt = { $lt: before };
  }
  const messages = await Message.find(filter).sort({ createdAt: -1 }).limit(PAGE_SIZE);
  res.json({
    success: true,
    messages: messages.reverse().map(formatMessage),
    hasMore: messages.length === PAGE_SIZE,
  });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const text = cleanMessageText(req.body?.text);
  const convo = await loadConversationFor(req.params.id, req.userId);
  const role = roleIn(convo, req.userId);

  const message = await Message.create({ conversation: convo._id, sender: req.userId, text });
  await Conversation.updateOne(
    { _id: convo._id },
    {
      $set: { lastMessage: { text: text.slice(0, 200), sender: req.userId, createdAt: message.createdAt } },
      $inc: role === 'buyer' ? { unreadBySeller: 1 } : { unreadByBuyer: 1 },
    }
  );

  const payload = formatMessage(message);
  emitToUser(convo.buyer, 'message', payload);
  emitToUser(convo.seller, 'message', payload);

  res.status(201).json({ success: true, message: payload });
});

export const markRead = asyncHandler(async (req, res) => {
  const convo = await loadConversationFor(req.params.id, req.userId);
  const field = roleIn(convo, req.userId) === 'buyer' ? 'unreadByBuyer' : 'unreadBySeller';
  await Conversation.updateOne({ _id: convo._id }, { $set: { [field]: 0 } }, { timestamps: false });
  emitToUser(req.userId, 'read', { conversationId: String(convo._id) });
  res.json({ success: true });
});
