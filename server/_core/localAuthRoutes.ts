import type { Express, Request, Response } from "express";
import { getSessionCookieOptions } from "./cookies";
import { authenticateLocalUser, createSession, hashPassword, localIdentity, normalizeEmail, validateLocalPassword } from "./localAuth";
import * as db from "../db";
import { COOKIE_NAME } from "@shared/const";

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
      res.status(400).json({ error: "E-mail ou senha inválidos" });
      return;
    }
    const user = await authenticateLocalUser(email, password);
    if (!user) {
      res.status(401).json({ error: "E-mail ou senha inválidos" });
      return;
    }
    const token = await createSession(user);
    res.cookie(COOKIE_NAME, token, { ...secureCookieOptions(req), maxAge: 8 * 60 * 60 * 1000 });
    res.json({ user: publicUser(user) });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    res.clearCookie(COOKIE_NAME, secureCookieOptions(req));
    res.json({ success: true });
  });
}
