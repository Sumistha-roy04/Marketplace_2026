import mongoose from 'mongoose';

// Connect to MongoDB with fallback to local instance
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/marketplace';

  if (!process.env.MONGODB_URI) {
    console.warn('[Database] Using local MongoDB instance');
  }

  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log('[Database] Connected successfully');
  return mongoose.connection;
};

export default connectDB;
