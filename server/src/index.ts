import { env } from './config/env.js';
import { connectDb, disconnectDb } from './db/connect.js';
import { createApp } from './app.js';

await connectDb();

// 0.0.0.0 so a phone on the same Wi-Fi can reach the dev server.
const server = createApp().listen(env.PORT, '0.0.0.0', () => {
  console.log(`Nemo API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down…`);
  server.close();
  await disconnectDb();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
