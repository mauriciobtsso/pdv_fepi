import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { authenticateLocalRequest } from "./localAuth";
import type { User } from "../../drizzle/schema";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  sessionKey: string | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;
  let sessionKey: string | null = null;

  try {
    const authenticated = await authenticateLocalRequest(opts.req);
    user = authenticated.user;
    sessionKey = authenticated.sessionKey;
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
    sessionKey,
  };
}
