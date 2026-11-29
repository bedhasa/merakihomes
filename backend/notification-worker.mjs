/**
 * Standalone notification outbox worker. Optional: by default the API process runs the worker.
 * Deploy this as its own service (npm run worker:notifications) and set
 * NOTIFICATIONS_WORKER_ENABLED=false on the API to move delivery out of the request process.
 */
import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from './index.mjs';
import { createNotificationService } from './notifications/index.mjs';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env') });

const pool = createPool();
try {
  await pool.query('SELECT 1');
} catch (e) {
  console.error('Database connection failed:', e.message);
  await pool.end();
  process.exit(1);
}

const notifications = createNotificationService({ pool });
notifications.startWorker();
console.log(
  `Notification worker started (email: ${notifications.transports.email.name}, push: ${notifications.transports.push?.name ?? 'off'}).`,
);

let stopping = false;
const shutdown = async (signal) => {
  if (stopping) return;
  stopping = true;
  console.log(`${signal} received; stopping the notification worker.`);
  setTimeout(() => process.exit(1), Number(process.env.SHUTDOWN_TIMEOUT_MS || 10_000)).unref();
  await notifications.stopWorker();
  await pool.end();
  process.exit(0);
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
