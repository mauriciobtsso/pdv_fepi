import type { Express, Request, Response } from "express";
import { randomUUID } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import { getSessionCookieOptions } from "./cookies";
import { authenticateLocalUser, createSession, getSessionKeyFromToken, hashPassword, localIdentity, normalizeEmail, validateLocalPassword } from "./localAuth";
import * as db from "../db";
import { COOKIE_NAME } from "@shared/const";
import { createAuthSession, getActiveAuthSession, listActiveAuthSessions, revokeAuthSession } from "../authSessions";
import { writeAccessAudit } from "../users";

function publicUser(user: NonNullable<Awaited<ReturnType<typeof db.getUserByEmail>>>) {
  const { passwordHash: _hash, passwordSalt: _salt, ...safe } = user;
  return safe;
}

export async function ensureBootstrapAdmin() {
  const email = process.env.LOCAL_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.LOCAL_BOOTSTRAP_ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!email || !password) throw new Error("LOCAL_BOOTSTRAP_ADMIN_EMAIL and LOCAL_BOOTSTRAP_ADMIN_PASSWORD must be provided together");
  if (!validateLocalPassword(password)) throw new Error("LOCAL_BOOTSTRAP_ADMIN_PASSWORD must contain between 12 and 256 characters");
  const existing = await db.getUserByEmail(email);
  if (existing) return;
  const { hash, salt } = await hashPassword(password);
  await db.createLocalAdmin({
    openId: localIdentity(),
    email,
    name: process.env.LOCAL_BOOTSTRAP_ADMIN_NAME?.trim() || "Administrador inicial",
    passwordHash: hash,
    passwordSalt: salt,
  });
  console.log("[Auth] Local bootstrap administrator created");
}

function secureCookieOptions(req: Request) {
  const isSecure = req.secure || req.headers["x-forwarded-proto"] === "https" || process.env.NODE_ENV === "production";
  return { ...getSessionCookieOptions(req), sameSite: isSecure ? "lax" as const : "lax" as const, secure: isSecure };
}

export function registerLocalAuthRoutes(app: Express) {
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const email = typeof req.body?.email === "string" ? normalizeEmail(req.body.email) : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !validateLocalPassword(password)) {
      await writeAccessAudit({ action: "login.failed", success: false, ipAddress: req.ip, userAgent: req.get("user-agent"), details: { reason: "invalid_input" } });
      res.status(400).json({ error: "E-mail ou senha inválidos" });
      return;
    }
    const user = await authenticateLocalUser(email, password);
    if (!user) {
      await writeAccessAudit({ action: "login.failed", success: false, ipAddress: req.ip, userAgent: req.get("user-agent"), details: { reason: "invalid_credentials", email } });
      res.status(401).json({ error: "E-mail ou senha inválidos" });
      return;
    }
    const deviceId = typeof req.body?.deviceId === "string" && req.body.deviceId.length <= 128 ? req.body.deviceId : `device-${randomUUID()}`;
    const deviceLabel = typeof req.body?.deviceLabel === "string" ? req.body.deviceLabel.slice(0, 160) : "Navegador";
    const activeSessions = await listActiveAuthSessions(user.id);
    const revokeIds = Array.isArray(req.body?.revokeSessionIds) ? req.body.revokeSessionIds.filter((id: unknown): id is number => Number.isInteger(id)) : [];
    if (revokeIds.length) {
      for (const id of revokeIds) await revokeAuthSession(id, user.id, "login_concorrente_confirmado");
    }
    const remaining = activeSessions.filter(session => !revokeIds.includes(session.id));
    if (remaining.length) {
      await writeAccessAudit({ userId: user.id, action: "login.conflict", success: false, ipAddress: req.ip, userAgent: req.get("user-agent"), details: { activeSessionCount: remaining.length } });
      res.status(409).json({ error: "SESSION_CONFLICT", sessions: remaining.map(session => ({ id: session.id, deviceLabel: session.deviceLabel || "Dispositivo", lastSeenAt: session.lastSeenAt, createdAt: session.createdAt })) });
      return;
    }
    const sessionKey = randomUUID().replaceAll("-", "");
    await createAuthSession({ sessionKey, userId: user.id, deviceId, deviceLabel, ipAddress: req.ip, userAgent: req.get("user-agent") });
    const token = await createSession(user, sessionKey);
    await writeAccessAudit({ userId: user.id, action: "login.success", success: true, ipAddress: req.ip, userAgent: req.get("user-agent"), details: { deviceLabel } });
    res.cookie(COOKIE_NAME, token, { ...secureCookieOptions(req), maxAge: 8 * 60 * 60 * 1000 });
    res.json({ user: publicUser(user) });
  });

  app.post("/api/auth/logout", async (req: Request, res: Response) => {
    const cookies = parseCookieHeader(req.headers.cookie ?? "");
    const sessionKey = await getSessionKeyFromToken(cookies[COOKIE_NAME]);
    if (sessionKey) {
      const session = await getActiveAuthSession(sessionKey);
      if (session) await revokeAuthSession(session.id, session.userId, "logout");
    }
    res.clearCookie(COOKIE_NAME, secureCookieOptions(req));
    res.json({ success: true });
  });
}
