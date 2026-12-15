import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { permissionProcedure, permissionProcedureAny, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createProduct, getCatalogStats, listProducts, updateProduct } from "./catalog";
import { assignUserProfile, claimPendingInvite, createOperatorInvite, createProfile, ensureAccessCatalog, getUserAccessSummary, listPermissionCatalog, listPendingInvites, listProfiles, listUsers, updateUserStatus } from "./users";
import { closeCash, createTerminal, heartbeatCash, listTerminals, openCash, updateTerminalStatus } from "./pos";
import { createSale, getSaleReceipt, listRecentSales } from "./sales";
import { createSaleAdjustment } from "./adjustments";
import { z } from "zod";

const productInput = z.object({
  title: z.string().trim().min(2).max(255),
  author: z.string().max(255).optional().nullable(),
  publisher: z.string().max(255).optional().nullable(),
  category: z.string().max(120).optional().nullable(),
  thematicArea: z.string().max(120).optional().nullable(),
  bookProfile: z.string().max(120).optional().nullable(),
  isbn: z.string().max(32).optional().nullable(),
  ean: z.string().max(32).optional().nullable(),
  sku: z.string().max(64).optional().nullable(),
  barcode: z.string().max(64).optional().nullable(),
  acquisitionCost: z.coerce.number().min(0).max(999999999).default(0),
  salePrice: z.coerce.number().min(0).max(999999999),
  stockTotal: z.coerce.number().int().min(0).max(2147483647).default(0),
  stockReserved: z.coerce.number().int().min(0).max(2147483647).default(0),
  stockConsigned: z.coerce.number().int().min(0).max(2147483647).default(0),
  origin: z.string().max(120).optional().nullable(),
  location: z.string().max(120).optional().nullable(),
  availability: z.enum(["available", "inactive"]).default("available"),
});

const listInput = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(50).default(12),
  search: z.string().max(255).optional(),
  category: z.string().max(120).optional(),
  availability: z.enum(["all", "available", "inactive"]).default("all"),
  consignedOnly: z.boolean().default(false),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(async opts => {
      if (!opts.ctx.user) return null;
      await claimPendingInvite(opts.ctx.user.id, opts.ctx.user.email);
      let access: Awaited<ReturnType<typeof getUserAccessSummary>> = { profiles: [], permissions: [] };
      try {
        access = await getUserAccessSummary(opts.ctx.user.id);
      } catch {
        // A sessão local continua válida mesmo quando o catálogo de acesso ainda não foi inicializado.
      }
      const { passwordHash: _passwordHash, passwordSalt: _passwordSalt, ...safeUser } = opts.ctx.user;
      return { ...safeUser, access };
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  catalog: router({
    stats: permissionProcedure("catalog.read").query(() => getCatalogStats()),
    list: permissionProcedure("catalog.read").input(listInput).query(({ input }) => listProducts(input)),
    create: permissionProcedure("catalog.write").input(productInput).mutation(({ input, ctx }) => createProduct(input, ctx.user.id)),
    update: permissionProcedure("catalog.write").input(productInput.extend({ id: z.number().int().positive() })).mutation(({ input, ctx }) => updateProduct(input, ctx.user.id)),
  }),

  users: router({
    list: permissionProcedureAny("users.read", "users.manage").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(12), search: z.string().max(255).optional(), status: z.enum(["all", "active", "suspended"]).default("all") })).query(({ input }) => listUsers(input)),
    profiles: permissionProcedureAny("users.read", "users.profiles.manage", "users.manage").query(async () => { await ensureAccessCatalog(); return listProfiles(); }),
    permissions: permissionProcedureAny("users.read", "users.profiles.manage", "users.manage").query(() => listPermissionCatalog()),
    invites: permissionProcedureAny("users.read", "users.invites.manage", "users.manage").query(() => listPendingInvites()),
    createProfile: permissionProcedureAny("users.profiles.manage", "users.manage").input(z.object({ name: z.string().trim().min(2).max(120), code: z.string().trim().min(2).max(64), description: z.string().max(255).optional().nullable(), permissionCodes: z.array(z.string().max(100)).max(100) })).mutation(({ input, ctx }) => createProfile(input, ctx.user.id)),
    invite: permissionProcedureAny("users.invites.manage", "users.manage").input(z.object({ email: z.string().email().max(320), profileId: z.number().int().positive(), expiresInDays: z.number().int().min(1).max(30).default(7) })).mutation(({ input, ctx }) => createOperatorInvite(input, ctx.user.id)),
    setStatus: permissionProcedure("users.manage").input(z.object({ userId: z.number().int().positive(), status: z.enum(["active", "suspended"]) })).mutation(({ input, ctx }) => updateUserStatus(input.userId, input.status, ctx.user.id)),
    assignProfile: permissionProcedure("users.manage").input(z.object({ userId: z.number().int().positive(), profileId: z.number().int().positive() })).mutation(({ input, ctx }) => assignUserProfile(input.userId, input.profileId, ctx.user.id)),
  }),

  pos: router({
    terminals: permissionProcedureAny("pos.terminals.read", "pos.open").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20), status: z.enum(["all", "active", "inactive"]).default("all") })).query(({ input }) => listTerminals(input)),
    createTerminal: permissionProcedure("pos.manage").input(z.object({ code: z.string().trim().min(2).max(32), name: z.string().trim().min(2).max(120), location: z.string().max(160).optional().nullable() })).mutation(({ input, ctx }) => createTerminal(input, ctx.user.id)),
    setTerminalStatus: permissionProcedure("pos.manage").input(z.object({ terminalId: z.number().int().positive(), status: z.enum(["active", "inactive"]) })).mutation(({ input, ctx }) => updateTerminalStatus(input.terminalId, input.status, ctx.user.id)),
    openCash: permissionProcedureAny("pos.cash.open", "pos.open").input(z.object({ terminalId: z.number().int().positive(), openingAmount: z.coerce.number().min(0).max(999999999) })).mutation(({ input, ctx }) => openCash(input, ctx.user.id)),
    closeCash: permissionProcedureAny("pos.cash.close", "pos.open").input(z.object({ sessionId: z.number().int().positive(), closingAmount: z.coerce.number().min(0).max(999999999), closingNotes: z.string().max(1000).optional().nullable() })).mutation(({ input, ctx }) => closeCash(input, ctx.user.id)),
    heartbeat: permissionProcedureAny("pos.cash.open", "pos.open").input(z.object({ sessionId: z.number().int().positive(), sessionKey: z.string().trim().min(40).max(64) })).mutation(({ input, ctx }) => heartbeatCash(input, ctx.user.id)),
    createSale: permissionProcedure("pos.sell").input(z.object({ terminalId: z.number().int().positive(), cashSessionId: z.number().int().positive(), idempotencyKey: z.string().trim().min(12).max(100), customerName: z.string().max(160).optional().nullable(), discount: z.coerce.number().min(0).max(999999999).default(0), items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() })).min(1).max(100), payments: z.array(z.object({ method: z.enum(["cash", "debit", "credit", "pix", "other"]), amount: z.coerce.number().min(0).max(999999999), installments: z.number().int().min(1).max(24).default(1), authorizationCode: z.string().max(120).optional().nullable() })).min(1).max(20) })).mutation(({ input, ctx }) => createSale(input, ctx.user.id)),
    recentSales: permissionProcedure("pos.sell").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(10) })).query(({ input }) => listRecentSales(input)),
    receipt: permissionProcedure("pos.sell").input(z.object({ saleId: z.number().int().positive() })).query(({ input }) => getSaleReceipt(input.saleId)),
    adjustSale: permissionProcedureAny("pos.adjust", "pos.sell").input(z.object({ saleId: z.number().int().positive(), idempotencyKey: z.string().trim().min(12).max(100), operation: z.enum(["cancel", "refund", "return", "exchange"]), reason: z.string().trim().min(5).max(500), items: z.array(z.object({ saleItemId: z.number().int().positive(), quantity: z.number().int().positive() })).max(100).optional(), replacementItems: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() })).max(100).optional() })).mutation(({ input, ctx }) => createSaleAdjustment(input, ctx.user.id)),
  }),
});

export type AppRouter = typeof appRouter;
