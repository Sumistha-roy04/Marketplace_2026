import mongoose from 'mongoose';

// Connect to MongoDB with fallback to local instance
const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.error('[Database] MONGODB_URI is not defined in environment variables');
    process.exit(1);
  }

  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log('[Database] Connected successfully');
  return mongoose.connection;
};

export default connectDB;
