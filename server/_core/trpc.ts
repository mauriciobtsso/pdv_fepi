import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { getUserAccessSummary } from "../users";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  if (ctx.user.status !== "active") {
    throw new TRPCError({ code: "FORBIDDEN", message: "A conta está suspensa. Procure um administrador." });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

function buildPermissionProcedure(permissionCodes: string[]) {
  return t.procedure.use(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.status !== "active") {
      throw new TRPCError({ code: "FORBIDDEN", message: "A conta não pode acessar esta funcionalidade." });
    }
    if (ctx.user.role === "admin") return next({ ctx: { ...ctx, user: ctx.user } });
    const access = await getUserAccessSummary(ctx.user.id);
    if (!access.permissions.some(item => permissionCodes.includes(item.code))) {
      throw new TRPCError({ code: "FORBIDDEN", message: `Permissão necessária: ${permissionCodes.join(" ou ")}.` });
    }
    return next({ ctx: { ...ctx, user: ctx.user } });
  });
}

export const permissionProcedure = (permissionCode: string) => buildPermissionProcedure([permissionCode]);
export const permissionProcedureAny = (...permissionCodes: string[]) => buildPermissionProcedure(permissionCodes);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.status !== "active" || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
