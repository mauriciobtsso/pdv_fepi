import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createProduct, getCatalogStats, listProducts, updateProduct } from "./catalog";
import { assignUserProfile, claimPendingInvite, createOperatorInvite, createProfile, ensureAccessCatalog, getUserAccessSummary, listPermissionCatalog, listPendingInvites, listProfiles, listUsers, updateUserStatus } from "./users";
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
        // A sessão OAuth continua válida durante a migração ou em testes sem o banco de acesso.
      }
      return { ...opts.ctx.user, access };
    }),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  catalog: router({
    stats: protectedProcedure.query(() => getCatalogStats()),
    list: protectedProcedure.input(listInput).query(({ input }) => listProducts(input)),
    create: adminProcedure.input(productInput).mutation(({ input, ctx }) => createProduct(input, ctx.user.id)),
    update: adminProcedure.input(productInput.extend({ id: z.number().int().positive() })).mutation(({ input, ctx }) => updateProduct(input, ctx.user.id)),
  }),

  users: router({
    list: adminProcedure.input(z.object({ page: z.number().int().min(1).default(1), pageSize: z.number().int().min(1).max(50).default(12), search: z.string().max(255).optional(), status: z.enum(["all", "active", "suspended"]).default("all") })).query(({ input }) => listUsers(input)),
    profiles: adminProcedure.query(async () => { await ensureAccessCatalog(); return listProfiles(); }),
    permissions: adminProcedure.query(() => listPermissionCatalog()),
    invites: adminProcedure.query(() => listPendingInvites()),
    createProfile: adminProcedure.input(z.object({ name: z.string().trim().min(2).max(120), code: z.string().trim().min(2).max(64), description: z.string().max(255).optional().nullable(), permissionCodes: z.array(z.string().max(100)).max(100) })).mutation(({ input, ctx }) => createProfile(input, ctx.user.id)),
    invite: adminProcedure.input(z.object({ email: z.string().email().max(320), profileId: z.number().int().positive(), expiresInDays: z.number().int().min(1).max(30).default(7) })).mutation(({ input, ctx }) => createOperatorInvite(input, ctx.user.id)),
    setStatus: adminProcedure.input(z.object({ userId: z.number().int().positive(), status: z.enum(["active", "suspended"]) })).mutation(({ input, ctx }) => updateUserStatus(input.userId, input.status, ctx.user.id)),
    assignProfile: adminProcedure.input(z.object({ userId: z.number().int().positive(), profileId: z.number().int().positive() })).mutation(({ input, ctx }) => assignUserProfile(input.userId, input.profileId, ctx.user.id)),
  }),
});

export type AppRouter = typeof appRouter;
