import { describe, expect, it } from "vitest";
import { initTRPC } from "@trpc/server";
import type { TrpcContext } from "./_core/context";
import { adminProcedure, protectedProcedure, router } from "./_core/trpc";

const testRouter = router({
  protectedAction: protectedProcedure.query(() => ({ ok: true })),
  adminAction: adminProcedure.query(() => ({ ok: true })),
});

type User = NonNullable<TrpcContext["user"]>;

function context(user: User | null): TrpcContext {
  return {
    user,
    req: { headers: {}, protocol: "https" } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

function user(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    openId: "access-test-user",
    email: "access@example.com",
    name: "Access Test",
    loginMethod: "manus",
    teamRole: null,
    role: "user",
    status: "active",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
}

describe("controle de acesso", () => {
  it("recusa procedimento protegido para conta suspensa", async () => {
    const caller = testRouter.createCaller(context(user({ status: "suspended" })));
    await expect(caller.protectedAction()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("permite procedimento protegido para conta ativa", async () => {
    const caller = testRouter.createCaller(context(user()));
    await expect(caller.protectedAction()).resolves.toEqual({ ok: true });
  });

  it("exige papel admin para procedimento administrativo", async () => {
    const caller = testRouter.createCaller(context(user({ role: "user" })));
    await expect(caller.adminAction()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("permite procedimento administrativo para admin ativo", async () => {
    const caller = testRouter.createCaller(context(user({ role: "admin" })));
    await expect(caller.adminAction()).resolves.toEqual({ ok: true });
  });
});
