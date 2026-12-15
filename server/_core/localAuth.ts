import { randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
import type { Request } from "express";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { COOKIE_NAME } from "@shared/const";
import { getActiveAuthSession } from "../authSessions";

const scrypt = promisify(scryptCallback);
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PASSWORD_MIN_LENGTH = 12;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validateLocalPassword(password: string) {
  return typeof password === "string" && password.length >= PASSWORD_MIN_LENGTH && password.length <= 256;
}

export async function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  if (!validateLocalPassword(password)) throw new Error("Password must contain between 12 and 256 characters");
  const derived = await scrypt(password, salt, 64) as Buffer;
  return { salt, hash: derived.toString("hex") };
}

export async function verifyPassword(password: string, salt: string, expectedHash: string) {
  if (!validateLocalPassword(password)) return false;
  const derived = await scrypt(password, salt, 64) as Buffer;
  const expected = Buffer.from(expectedHash, "hex");
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

export async function createSession(user: Pick<User, "id" | "openId" | "name">, sessionKey: string) {
  const now = Date.now();
  return new SignJWT({ userId: user.id, openId: user.openId, name: user.name ?? "", sid: sessionKey })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt(Math.floor(now / 1000))
    .setExpirationTime(Math.floor((now + SESSION_TTL_MS) / 1000))
    .sign(getSessionSecret());
}

export async function getUserFromSession(token: string | undefined | null) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"] });
    const userId = typeof payload.userId === "number" ? payload.userId : Number(payload.userId);
    const sid = typeof payload.sid === "string" ? payload.sid : "";
    if (!Number.isInteger(userId) || userId <= 0) return null;
    const session = sid ? await getActiveAuthSession(sid) : null;
    if (!session || session.userId !== userId) return null;
    const user = await db.getUserById(userId);
    return user?.status === "active" && user.passwordHash ? user : null;
  } catch {
    return null;
  }
}

export async function authenticateLocalRequest(req: Request) {
  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  const token = cookies[COOKIE_NAME];
  const user = await getUserFromSession(token);
  if (!user || !token) return { user: null, sessionKey: null };
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"] });
    return { user, sessionKey: typeof payload.sid === "string" ? payload.sid : null };
  } catch { return { user: null, sessionKey: null }; }
}

export async function getSessionKeyFromToken(token: string | undefined | null) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), { algorithms: ["HS256"] });
    return typeof payload.sid === "string" ? payload.sid : null;
  } catch { return null; }
}

export async function authenticateLocalUser(email: string, password: string) {
  const user = await db.getUserByEmail(normalizeEmail(email));
  if (!user || user.status !== "active" || !user.passwordHash || !user.passwordSalt) return null;
  return await verifyPassword(password, user.passwordSalt, user.passwordHash) ? user : null;
}

export function localIdentity() {
  return `local:${randomUUID()}`;
}

export { normalizeEmail, PASSWORD_MIN_LENGTH, SESSION_TTL_MS };
