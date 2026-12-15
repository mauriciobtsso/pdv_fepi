import { and, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import { productAuditLog, productImportReports, products, users } from "../drizzle/schema";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";

function requireDb() {
  return getDb().then(db => {
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
    return db;
  });
}

export type ImportReportValues = {
  actorId: number;
  sourceName?: string | null;
  created: number;
  updated: number;
  ignored: number;
  errors: Array<{ row: number; message: string }>;
};

export async function persistImportReport(input: ImportReportValues) {
  const db = await requireDb();
  const [result] = await db.insert(productImportReports).values({
    actorId: input.actorId,
    sourceName: input.sourceName?.trim() || null,
    createdCount: input.created,
    updatedCount: input.updated,
    ignoredCount: input.ignored,
    errorCount: input.errors.length,
    details: JSON.stringify(input.errors),
  });
  return Number(result.insertId);
}

export async function listImportReports(input: { page: number; pageSize: number; sourceName?: string }) {
  const db = await requireDb();
  const where = input.sourceName?.trim() ? like(productImportReports.sourceName, `%${input.sourceName.trim()}%`) : undefined;
  const offset = (input.page - 1) * input.pageSize;
  const [items, count] = await Promise.all([
    db.select({
      id: productImportReports.id,
      sourceName: productImportReports.sourceName,
      createdCount: productImportReports.createdCount,
      updatedCount: productImportReports.updatedCount,
      ignoredCount: productImportReports.ignoredCount,
      errorCount: productImportReports.errorCount,
      details: productImportReports.details,
      createdAt: productImportReports.createdAt,
      actorId: productImportReports.actorId,
      actorName: users.name,
      actorEmail: users.email,
    }).from(productImportReports).leftJoin(users, eq(users.id, productImportReports.actorId)).where(where).orderBy(desc(productImportReports.createdAt), desc(productImportReports.id)).limit(input.pageSize).offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(productImportReports).where(where),
  ]);
  const total = Number(count[0]?.total ?? 0);
  return { items, total, page: input.page, pageSize: input.pageSize, totalPages: Math.max(1, Math.ceil(total / input.pageSize)) };
}

export async function listProductAudit(input: { page: number; pageSize: number; productId?: number; action?: "all" | "created" | "updated" | "deleted"; actorId?: number; from?: Date; to?: Date }) {
  const db = await requireDb();
  const filters = [];
  if (input.productId) filters.push(eq(productAuditLog.productId, input.productId));
  if (input.action && input.action !== "all") filters.push(eq(productAuditLog.action, input.action));
  if (input.actorId) filters.push(eq(productAuditLog.actorId, input.actorId));
  if (input.from) filters.push(gte(productAuditLog.createdAt, input.from));
  if (input.to) filters.push(lte(productAuditLog.createdAt, input.to));
  const where = filters.length ? and(...filters) : undefined;
  const offset = (input.page - 1) * input.pageSize;
  const [items, count] = await Promise.all([
    db.select({ id: productAuditLog.id, productId: productAuditLog.productId, action: productAuditLog.action, beforeData: productAuditLog.beforeData, afterData: productAuditLog.afterData, createdAt: productAuditLog.createdAt, actorId: productAuditLog.actorId, actorName: users.name, actorEmail: users.email, productTitle: products.title }).from(productAuditLog).leftJoin(users, eq(users.id, productAuditLog.actorId)).leftJoin(products, eq(products.id, productAuditLog.productId)).where(where).orderBy(desc(productAuditLog.createdAt), desc(productAuditLog.id)).limit(input.pageSize).offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(productAuditLog).where(where),
  ]);
  const total = Number(count[0]?.total ?? 0);
  return { items, total, page: input.page, pageSize: input.pageSize, totalPages: Math.max(1, Math.ceil(total / input.pageSize)) };
}
