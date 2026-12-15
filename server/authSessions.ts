import { and, eq, isNull, gt, or } from "drizzle-orm";
import { authSessions, type AuthSession } from "../drizzle/schema";
import { getDb } from "./db";

export const AUTH_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
export const AUTH_HEARTBEAT_INTERVAL_MS = 60 * 1000;

function activeWhere(sessionKey: string) {
  return and(eq(authSessions.sessionKey, sessionKey), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, new Date()));
}

export async function createAuthSession(input: { sessionKey: string; userId: number; deviceId: string; deviceLabel?: string | null; ipAddress?: string | null; userAgent?: string | null; }) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const expiresAt = new Date(Date.now() + AUTH_SESSION_TTL_MS);
  await db.insert(authSessions).values({ ...input, expiresAt, lastSeenAt: new Date() });
  return { expiresAt };
}

export async function getActiveAuthSession(sessionKey: string): Promise<AuthSession | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(authSessions).where(activeWhere(sessionKey)).limit(1);
  return rows[0] ?? null;
}

export async function listActiveAuthSessions(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: authSessions.id, deviceId: authSessions.deviceId, deviceLabel: authSessions.deviceLabel, ipAddress: authSessions.ipAddress, createdAt: authSessions.createdAt, lastSeenAt: authSessions.lastSeenAt, expiresAt: authSessions.expiresAt }).from(authSessions).where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt), gt(authSessions.expiresAt, new Date())));
}

export async function revokeAuthSession(sessionId: number, userId: number, reason: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(authSessions).set({ revokedAt: new Date(), revokedReason: reason }).where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
}

export async function revokeAllAuthSessions(userId: number, reason: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(authSessions).set({ revokedAt: new Date(), revokedReason: reason }).where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
}

export async function touchAuthSession(sessionKey: string) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.update(authSessions).set({ lastSeenAt: new Date() }).where(activeWhere(sessionKey));
  const header = Array.isArray(result) ? result[0] : result;
  return Number((header as { affectedRows?: number }).affectedRows ?? 0) > 0;
}
