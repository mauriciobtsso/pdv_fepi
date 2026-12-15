import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, permissionProcedure, permissionProcedureAny, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createProduct, deleteHomologationProduct, getCatalogStats, listProducts, updateProduct } from "./catalog";
import { assignUserProfile, claimPendingInvite, createOperatorInvite, createProfile, ensureAccessCatalog, getUserAccessSummary, listPermissionCatalog, listPendingInvites, listProfiles, listUsers, revokeOperatorInvite, updateUserStatus } from "./users";
import { closeCash, createTerminal, getCashClosureReport, heartbeatCash, listTerminals, openCash, updateTerminalStatus } from "./pos";
import { createSale, getSaleReceipt, listRecentSales } from "./sales";
import { createSaleAdjustment } from "./adjustments";
import { z } from "zod";
import { deleteInstitution, getInstitution, lookupCep, lookupCnpj, saveInstitution } from "./institution";
import { importProducts } from "./productImport";
import { getOperationalReportDetails, getOperationalReports, listImportReports, listProductAudit } from "./reports";
import { parse as parseCookieHeader } from "cookie";
import { getSessionKeyFromToken } from "./_core/localAuth";
import { getActiveAuthSession, touchAuthSession, revokeAuthSession } from "./authSessions";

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

const productImportInput = z.object({
  sourceName: z.string().max(255).optional().nullable(),
  rows: z.array(z.object({ barcode: z.unknown().optional(), title: z.unknown().optional(), acquisitionCost: z.unknown().optional(), salePrice: z.unknown().optional(), stockTotal: z.unknown().optional(), publisher: z.unknown().optional(), category: z.unknown().optional(), origin: z.unknown().optional(), sku: z.unknown().optional(), ean: z.unknown().optional(), isbn: z.unknown().optional(), availability: z.unknown().optional() })).min(1).max(5000),
});

const institutionInput = z.object({
  legalName: z.string().trim().min(2).max(255),
  tradeName: z.string().max(255).optional().nullable(),
  cnpj: z.string().min(14).max(18),
  cpf: z.string().max(14).optional().nullable(),
  cep: z.string().max(9).optional().nullable(),
  street: z.string().max(255).optional().nullable(),
  number: z.string().max(20).optional().nullable(),
  complement: z.string().max(120).optional().nullable(),
  neighborhood: z.string().max(120).optional().nullable(),
  city: z.string().max(120).optional().nullable(),
  state: z.string().max(2).optional().nullable(),
  phone: z.string().max(20).optional().nullable(),
  email: z.string().email().max(320).optional().nullable(),
  website: z.string().max(255).optional().nullable(),
  instagram: z.string().max(120).optional().nullable(),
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
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const cookies = parseCookieHeader(ctx.req.headers.cookie ?? "");
      const sessionKey = await getSessionKeyFromToken(cookies[COOKIE_NAME]);
      if (sessionKey) {
        const session = await getActiveAuthSession(sessionKey);
        if (session) await revokeAuthSession(session.id, session.userId, "logout");
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    heartbeat: protectedProcedure.mutation(async ({ ctx }) => ({ alive: Boolean(ctx.sessionKey && await touchAuthSession(ctx.sessionKey)) })),
  }),

  catalog: router({
    stats: permissionProcedure("catalog.read").query(() => getCatalogStats()),
    list: permissionProcedure("catalog.read").input(listInput).query(({ input }) => listProducts(input)),
    create: permissionProcedure("catalog.write").input(productInput).mutation(({ input, ctx }) => createProduct(input, ctx.user.id)),
    update: permissionProcedure("catalog.write").input(productInput.extend({ id: z.number().int().positive() })).mutation(({ input, ctx }) => updateProduct(input, ctx.user.id)),
    import: permissionProcedure("catalog.write").input(productImportInput).mutation(({ input, ctx }) => importProducts(input.rows, ctx.user.id, input.sourceName)),
    cleanupHomologation: adminProcedure.input(z.object({ productId: z.literal(30001) })).mutation(({ input, ctx }) => deleteHomologationProduct(input.productId, ctx.user.id)),
  }),

  reports: router({
    imports: permissionProcedureAny("catalog.read", "catalog.write").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20), sourceName: z.string().max(255).optional() })).query(({ input }) => listImportReports(input)),
    productAudit: permissionProcedureAny("catalog.read", "catalog.write").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20), productId: z.number().int().positive().optional(), action: z.enum(["all", "created", "updated", "deleted"]).default("all"), actorId: z.number().int().positive().optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional() })).query(({ input }) => listProductAudit({ ...input, from: input.from ? new Date(input.from) : undefined, to: input.to ? new Date(input.to) : undefined })),
    operational: permissionProcedureAny("pos.sell", "pos.cash.open", "pos.audit", "catalog.read").input(z.object({ from: z.string().datetime().optional(), to: z.string().datetime().optional(), operatorId: z.number().int().positive().optional(), terminalId: z.number().int().positive().optional() })).query(({ input }) => getOperationalReports({ ...input, from: input.from ? new Date(input.from) : undefined, to: input.to ? new Date(input.to) : undefined })),
    details: permissionProcedureAny("pos.sell", "pos.cash.open", "pos.audit", "catalog.read").input(z.object({ section: z.enum(["sales", "adjustments", "reversals", "audit"]), page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(25), from: z.string().datetime().optional(), to: z.string().datetime().optional(), operatorId: z.number().int().positive().optional(), terminalId: z.number().int().positive().optional() })).query(({ input }) => getOperationalReportDetails({ ...input, from: input.from ? new Date(input.from) : undefined, to: input.to ? new Date(input.to) : undefined })),
  }),

  institution: router({
    get: adminProcedure.query(() => getInstitution()),
    save: adminProcedure.input(institutionInput).mutation(({ input, ctx }) => saveInstitution(input, ctx.user.id)),
    delete: adminProcedure.mutation(({ ctx }) => deleteInstitution(ctx.user.id)),
    lookupCep: adminProcedure.input(z.object({ cep: z.string().max(9) })).query(({ input }) => lookupCep(input.cep)),
    lookupCnpj: adminProcedure.input(z.object({ cnpj: z.string().max(18) })).query(({ input }) => lookupCnpj(input.cnpj)),
  }),

  users: router({
    list: permissionProcedureAny("users.read", "users.manage").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(12), search: z.string().max(255).optional(), status: z.enum(["all", "active", "suspended"]).default("all") })).query(({ input }) => listUsers(input)),
    profiles: permissionProcedureAny("users.read", "users.profiles.manage", "users.manage").query(async () => { await ensureAccessCatalog(); return listProfiles(); }),
    permissions: permissionProcedureAny("users.read", "users.profiles.manage", "users.manage").query(() => listPermissionCatalog()),
    invites: permissionProcedureAny("users.read", "users.invites.manage", "users.manage").query(() => listPendingInvites()),
    createProfile: permissionProcedureAny("users.profiles.manage", "users.manage").input(z.object({ name: z.string().trim().min(2).max(120), code: z.string().trim().min(2).max(64), description: z.string().max(255).optional().nullable(), permissionCodes: z.array(z.string().max(100)).max(100) })).mutation(({ input, ctx }) => createProfile(input, ctx.user.id)),
    invite: permissionProcedureAny("users.invites.manage", "users.manage").input(z.object({ email: z.string().email().max(320), profileId: z.number().int().positive(), expiresInDays: z.number().int().min(1).max(30).default(7) })).mutation(({ input, ctx }) => createOperatorInvite(input, ctx.user.id)),
    revokeInvite: permissionProcedureAny("users.invites.manage", "users.manage").input(z.object({ inviteId: z.number().int().positive() })).mutation(({ input, ctx }) => revokeOperatorInvite(input.inviteId, ctx.user.id)),
    setStatus: permissionProcedure("users.manage").input(z.object({ userId: z.number().int().positive(), status: z.enum(["active", "suspended"]) })).mutation(({ input, ctx }) => updateUserStatus(input.userId, input.status, ctx.user.id)),
    assignProfile: permissionProcedure("users.manage").input(z.object({ userId: z.number().int().positive(), profileId: z.number().int().positive() })).mutation(({ input, ctx }) => assignUserProfile(input.userId, input.profileId, ctx.user.id)),
  }),

  pos: router({
    terminals: permissionProcedureAny("pos.terminals.read", "pos.open").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(20), status: z.enum(["all", "active", "inactive"]).default("all") })).query(({ input }) => listTerminals(input)),
    createTerminal: permissionProcedure("pos.manage").input(z.object({ code: z.string().trim().min(2).max(32), name: z.string().trim().min(2).max(120), location: z.string().max(160).optional().nullable() })).mutation(({ input, ctx }) => createTerminal(input, ctx.user.id)),
    setTerminalStatus: permissionProcedure("pos.manage").input(z.object({ terminalId: z.number().int().positive(), status: z.enum(["active", "inactive"]) })).mutation(({ input, ctx }) => updateTerminalStatus(input.terminalId, input.status, ctx.user.id)),
    openCash: permissionProcedureAny("pos.cash.open", "pos.open").input(z.object({ terminalId: z.number().int().positive(), openingAmount: z.coerce.number().min(0).max(999999999) })).mutation(({ input, ctx }) => openCash(input, ctx.user.id)),
    closeCash: permissionProcedureAny("pos.cash.close", "pos.open").input(z.object({ sessionId: z.number().int().positive(), closingAmount: z.coerce.number().min(0).max(999999999).optional(), countedPayments: z.object({ cash: z.coerce.number().min(0).max(999999999).optional(), debit: z.coerce.number().min(0).max(999999999).optional(), credit: z.coerce.number().min(0).max(999999999).optional(), pix: z.coerce.number().min(0).max(999999999).optional(), other: z.coerce.number().min(0).max(999999999).optional() }).optional(), closingNotes: z.string().max(1000).optional().nullable() })).mutation(({ input, ctx }) => closeCash(input, ctx.user.id, ctx.user.role === "admin")),
    closureReport: permissionProcedureAny("pos.cash.close", "pos.open").input(z.object({ sessionId: z.number().int().positive() })).query(({ input }) => getCashClosureReport(input.sessionId)),
    heartbeat: permissionProcedureAny("pos.cash.open", "pos.open").input(z.object({ sessionId: z.number().int().positive(), sessionKey: z.string().trim().min(40).max(64) })).mutation(({ input, ctx }) => heartbeatCash(input, ctx.user.id)),
    createSale: permissionProcedure("pos.sell").input(z.object({ terminalId: z.number().int().positive(), cashSessionId: z.number().int().positive(), idempotencyKey: z.string().trim().min(12).max(100), customerName: z.string().max(160).optional().nullable(), discount: z.coerce.number().min(0).max(999999999).default(0), items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() })).min(1).max(100), payments: z.array(z.object({ method: z.enum(["cash", "debit", "credit", "pix", "other"]), amount: z.coerce.number().min(0).max(999999999), installments: z.number().int().min(1).max(24).default(1), authorizationCode: z.string().max(120).optional().nullable() })).min(1).max(20) })).mutation(({ input, ctx }) => createSale(input, ctx.user.id)),
    recentSales: permissionProcedure("pos.sell").input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(10) })).query(({ input }) => listRecentSales(input)),
    receipt: permissionProcedure("pos.sell").input(z.object({ saleId: z.number().int().positive() })).query(({ input }) => getSaleReceipt(input.saleId)),
    adjustSale: permissionProcedureAny("pos.adjust", "pos.sell").input(z.object({ saleId: z.number().int().positive(), idempotencyKey: z.string().trim().min(12).max(100), operation: z.enum(["cancel", "refund", "return", "exchange"]), reason: z.string().trim().min(5).max(500), items: z.array(z.object({ saleItemId: z.number().int().positive(), quantity: z.number().int().positive() })).max(100).optional(), replacementItems: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().positive() })).max(100).optional() })).mutation(({ input, ctx }) => createSaleAdjustment(input, ctx.user.id)),
  }),
});

export type AppRouter = typeof appRouter;
