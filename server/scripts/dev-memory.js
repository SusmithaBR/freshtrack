// Runs the API against a throwaway in-memory MongoDB, so the app can be tried
// without installing MongoDB or creating an Atlas cluster. Data is lost on exit.
import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDemoData } from './seedData.js';

const mongo = await MongoMemoryServer.create();
process.env.MONGO_URI = mongo.getUri('freshtrack');
process.env.JWT_SECRET ??= 'dev-only-secret-change-me';

console.log('In-memory MongoDB started. Data will be cleared when this process stops.');

await import('../src/server.js');

if (process.argv.includes('--seed')) {
  const { email, password } = await seedDemoData();
  console.log(`Demo account ready: ${email} / ${password}`);
}

process.on('exit', () => mongo.stop());
