import mongoose from 'mongoose';

// One conversation per buyer per listing
const conversationSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lastMessage: {
      text: { type: String, default: '' },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      createdAt: { type: Date },
    },
    // Messages each side hasn't read yet
    unreadByBuyer: { type: Number, default: 0, min: 0 },
    unreadBySeller: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

conversationSchema.index({ product: 1, buyer: 1 }, { unique: true });
conversationSchema.index({ buyer: 1, updatedAt: -1 });
conversationSchema.index({ seller: 1, updatedAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
