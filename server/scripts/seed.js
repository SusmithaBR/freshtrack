// Seeds a demo account into the database in MONGO_URI. Safe to re-run: it replaces the demo user.
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { seedDemoData } from './seedData.js';

await connectDB(env.mongoUri);
const { email, password } = await seedDemoData();
console.log(`Seeded demo account: ${email} / ${password}`);
await mongoose.disconnect();
