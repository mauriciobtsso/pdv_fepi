import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { createProduct, getCatalogStats, listProducts, updateProduct } from "./catalog";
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
    me: publicProcedure.query(opts => opts.ctx.user),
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
});

export type AppRouter = typeof appRouter;
