import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import {
  closeNeonPool,
  initNeonSchema,
  isNeonConfigured,
  writeFullSnapshotToNeon,
  type NeonAdminSessionRecord,
  type NeonHydratedDb,
  type NeonSessionRecord,
} from '../src/db/neon.ts';

async function main() {
  if (!isNeonConfigured()) {
    console.error('Error: DATABASE_URL is not set or not a valid postgres:// URL.');
    console.error('Set DATABASE_URL in your .env file (copied from Neon Dashboard) and retry.');
    process.exit(1);
  }

  const dataDir = path.resolve(process.cwd(), 'data');
  const jsonFile = path.resolve(dataDir, 'farm-server-store.json');
  if (!jsonFile.startsWith(dataDir + path.sep)) {
    throw new Error('Invalid migration path');
  }
  if (!fs.existsSync(jsonFile)) {
    console.error(`Error: ${jsonFile} not found.`);
    process.exit(1);
  }

  const raw = fs.readFileSync(jsonFile, 'utf8');
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const now = Date.now();

  const rawSessions = (parsed.sessions && typeof parsed.sessions === 'object'
    ? parsed.sessions
    : {}) as Record<string, NeonSessionRecord>;
  const activeSessions: Record<string, NeonSessionRecord> = {};
  for (const [k, v] of Object.entries(rawSessions)) {
    if (v && typeof v.userId === 'string' && typeof v.expiresAtMs === 'number' && v.expiresAtMs > now) {
      activeSessions[k] = v;
    }
  }

  const rawAdminSessions = (parsed.adminSessions && typeof parsed.adminSessions === 'object'
    ? parsed.adminSessions
    : {}) as Record<string, NeonAdminSessionRecord>;
  const activeAdminSessions: Record<string, NeonAdminSessionRecord> = {};
  for (const [k, v] of Object.entries(rawAdminSessions)) {
    if (v && typeof v.userId === 'string' && typeof v.expiresAtMs === 'number' && v.expiresAtMs > now) {
      activeAdminSessions[k] = v;
    }
  }

  const snapshot: NeonHydratedDb = {
    users: Array.isArray(parsed.users) ? (parsed.users as NeonHydratedDb['users']) : [],
    requests: Array.isArray(parsed.requests) ? (parsed.requests as NeonHydratedDb['requests']) : [],
    chat: Array.isArray(parsed.chat) ? (parsed.chat as NeonHydratedDb['chat']) : [],
    directMessages: Array.isArray(parsed.directMessages)
      ? (parsed.directMessages as NeonHydratedDb['directMessages'])
      : [],
    market: Array.isArray(parsed.market) ? (parsed.market as NeonHydratedDb['market']) : [],
    marketPayouts: [],
    trades: [],
    auditLogs: Array.isArray(parsed.auditLogs) ? (parsed.auditLogs as NeonHydratedDb['auditLogs']) : [],
    announcement:
      parsed.announcement && typeof parsed.announcement === 'object'
        ? (parsed.announcement as Record<string, unknown>)
        : null,
    economyConfig:
      parsed.economyConfig && typeof parsed.economyConfig === 'object'
        ? (parsed.economyConfig as Record<string, unknown>)
        : null,
    adminConfig:
      parsed.adminConfig && typeof parsed.adminConfig === 'object'
        ? (parsed.adminConfig as NeonHydratedDb['adminConfig'])
        : null,
    sessions: activeSessions,
    adminSessions: activeAdminSessions,
  };

  console.log('Initializing Neon PostgreSQL schema...');
  await initNeonSchema();
  console.log(
    `Migrating ${snapshot.users.length} users, ${snapshot.requests.length} requests, ` +
      `${snapshot.chat.length} chat messages, ${snapshot.directMessages.length} DMs, ` +
      `${snapshot.market.length} market listings, ${snapshot.auditLogs.length} audit logs...`
  );
  await writeFullSnapshotToNeon(snapshot);
  console.log('Migration completed successfully!');
}

main()
  .catch((err) => {
    console.error('Migration failed:', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeNeonPool();
  });
