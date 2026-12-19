import path from 'node:path';
import { mkdirSync } from 'node:fs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

let stopLocal: (() => Promise<unknown>) | undefined;

/**
 * Connects to MongoDB.
 * - MONGODB_URI set (Atlas or any server): use it.
 * - Not set, in development: start a local MongoDB automatically, saving data to
 *   server/.data so accounts survive restarts. No install needed.
 */
export async function connectDb(): Promise<void> {
  let uri = env.MONGODB_URI;

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(process.cwd(), '.data');
    mkdirSync(dbPath, { recursive: true });
    const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger', port: 27027 } });
    stopLocal = () => server.stop({ doCleanup: false });
    uri = server.getUri('nemo');
    console.log(`Local MongoDB running (data in ${dbPath})`);
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
  await stopLocal?.();
}
