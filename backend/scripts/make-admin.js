// Usage: npm run make-admin -- someone@example.com
// Gives an existing account the admin role. Roles are never set through the API.
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../src/index/db.js';
import User from '../src/models/User.js';

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error('Usage: npm run make-admin -- someone@example.com');
  process.exit(1);
}

try {
  await connectDB();
  const user = await User.findOneAndUpdate({ email }, { role: 'admin', isActive: true }, { new: true });
  if (!user) {
    console.error(`[Admin] No account with email ${email}. Register first, then run this again.`);
    process.exitCode = 1;
  } else {
    console.log(`[Admin] ${user.email} is now an admin. Log out and back in to see the Admin panel.`);
  }
} catch (err) {
  console.error('[Admin] Failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
