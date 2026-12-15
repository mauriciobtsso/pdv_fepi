import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";

const { getActiveAuthSession } = vi.hoisted(() => ({ getActiveAuthSession: vi.fn() }));
vi.mock("./authSessions", () => ({ getActiveAuthSession }));
vi.mock("./db", () => ({ getUserById: vi.fn(async () => ({ id: 7, status: "active", passwordHash: "hash" })) }));

import { getUserFromSession } from "./_core/localAuth";

const secret = "a".repeat(32);

async function token(payload: Record<string, unknown>, expiresIn = "1h") {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setIssuedAt().setExpirationTime(expiresIn).sign(new TextEncoder().encode(secret));
}

describe("sessões persistidas de autenticação", () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = secret;
    getActiveAuthSession.mockReset();
  });

  it("rejeita token legado sem sid", async () => {
    expect(await getUserFromSession(await token({ userId: 7 }))).toBeNull();
    expect(getActiveAuthSession).not.toHaveBeenCalled();
  });

  it("rejeita sessão revogada ou inexistente", async () => {
    getActiveAuthSession.mockResolvedValue(null);
    expect(await getUserFromSession(await token({ userId: 7, sid: "revoked-session" }))).toBeNull();
  });

  it("rejeita token expirado antes de consultar a sessão", async () => {
    const expired = await token({ userId: 7, sid: "expired-session" }, "0s");
    await new Promise(resolve => setTimeout(resolve, 5));
    expect(await getUserFromSession(expired)).toBeNull();
    expect(getActiveAuthSession).not.toHaveBeenCalled();
  });
});
