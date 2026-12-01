import mongoose from 'mongoose';

// Connect to MongoDB using MONGODB_URI
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('[Database] MONGODB_URI is not defined in environment variables');
    process.exit(1);
  }

  // Fail fast (10s) instead of hanging if the URI or network access is wrong
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });

  console.log('[Database] Connected successfully');
  return mongoose.connection;
};

export default connectDB;
