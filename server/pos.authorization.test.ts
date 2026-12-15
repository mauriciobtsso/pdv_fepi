import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { permissionProcedure, permissionProcedureAny, router } from "./_core/trpc";

const getUserAccessSummary = vi.hoisted(() => vi.fn());
vi.mock("./users", () => ({ getUserAccessSummary }));

const testRouter = router({
  sell: permissionProcedure("pos.sell").query(() => ({ ok: true })),
  manageTerminal: permissionProcedure("pos.manage").query(() => ({ ok: true })),
  inspectCash: permissionProcedureAny("pos.terminals.read", "pos.open").query(() => ({ ok: true })),
});

type User = NonNullable<TrpcContext["user"]>;
function context(user: User): TrpcContext {
  return { user, req: { headers: {}, protocol: "https" } as TrpcContext["req"], res: {} as TrpcContext["res"] };
}
function user(id = 10): User {
  return { id, openId: `pos-auth-${id}`, email: `pos-${id}@example.com`, name: "Usuário PDV", loginMethod: "local", teamRole: null, role: "user", status: "active", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
}

describe("permissões de PDV por perfil", () => {
  it("permite venda ao operador e recusa gerenciamento de terminal", async () => {
    getUserAccessSummary.mockResolvedValue({ permissions: [{ code: "pos.sell" }] });
    const caller = testRouter.createCaller(context(user(10)));
    await expect(caller.sell()).resolves.toEqual({ ok: true });
    await expect(caller.manageTerminal()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("permite consulta de caixa ao auditor autorizado e recusa venda", async () => {
    getUserAccessSummary.mockResolvedValue({ permissions: [{ code: "pos.terminals.read" }] });
    const caller = testRouter.createCaller(context(user(11)));
    await expect(caller.inspectCash()).resolves.toEqual({ ok: true });
    await expect(caller.sell()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("permite todas as rotas de teste para administrador ativo", async () => {
    const admin = { ...user(1), role: "admin" as const };
    const adminCaller = testRouter.createCaller(context(admin));
    await expect(adminCaller.sell()).resolves.toEqual({ ok: true });
    await expect(adminCaller.manageTerminal()).resolves.toEqual({ ok: true });
    await expect(adminCaller.inspectCash()).resolves.toEqual({ ok: true });
  });
});
