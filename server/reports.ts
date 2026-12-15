import { and, desc, eq, gte, like, lte, or, sql } from "drizzle-orm";
import { accessAuditLog, cashClosureReports, paymentReversals, posTerminals, productAuditLog, productImportReports, products, saleAdjustments, salePayments, sales, users } from "../drizzle/schema";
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

type OperationalFilter = { from?: Date; to?: Date; operatorId?: number; terminalId?: number };
export type OperationalDetailInput = OperationalFilter & { section: "sales" | "adjustments" | "reversals" | "audit"; page: number; pageSize: number };
function dateFilters(column: any, input: OperationalFilter) {
  const filters = [];
  if (input.from) filters.push(gte(column, input.from));
  if (input.to) filters.push(lte(column, input.to));
  return filters;
}
function sumMoney(values: Array<number | string | null | undefined>) { return values.reduce<number>((sum, value) => sum + Number(value ?? 0), 0); }
function rounded(value: number) { return Number(value.toFixed(2)); }
function parseJson(value: string | null) { try { return value ? JSON.parse(value) as Record<string, unknown> : null; } catch { return null; } }

export async function getOperationalReports(input: OperationalFilter) {
  const db = await requireDb();
  const salesFilters = [...dateFilters(sales.createdAt, input)];
  if (input.operatorId) salesFilters.push(eq(sales.operatorId, input.operatorId));
  if (input.terminalId) salesFilters.push(eq(sales.terminalId, input.terminalId));
  const saleWhere = salesFilters.length ? and(...salesFilters) : undefined;
  const adjustmentFilters = [...dateFilters(saleAdjustments.createdAt, input)];
  if (input.operatorId) adjustmentFilters.push(eq(saleAdjustments.operatorId, input.operatorId));
  if (input.terminalId) adjustmentFilters.push(eq(sales.terminalId, input.terminalId));
  const reversalFilters = [...dateFilters(paymentReversals.createdAt, input)];
  if (input.operatorId) reversalFilters.push(eq(sales.operatorId, input.operatorId));
  if (input.terminalId) reversalFilters.push(eq(sales.terminalId, input.terminalId));
  const closureFilters = [...dateFilters(cashClosureReports.createdAt, input)];
  if (input.terminalId) closureFilters.push(eq(cashClosureReports.terminalId, input.terminalId));
  const [saleRows, paymentRows, adjustmentRows, reversalRows, closureRows, auditRows, inventoryRows] = await Promise.all([
    db.select({ id: sales.id, receiptNumber: sales.receiptNumber, total: sales.total, status: sales.status, createdAt: sales.createdAt, operatorId: sales.operatorId, operatorName: users.name, terminalId: sales.terminalId, terminalCode: posTerminals.code }).from(sales).leftJoin(users, eq(users.id, sales.operatorId)).leftJoin(posTerminals, eq(posTerminals.id, sales.terminalId)).where(saleWhere).orderBy(desc(sales.createdAt)).limit(500),
    db.select({ id: salePayments.id, saleId: salePayments.saleId, method: salePayments.method, amount: salePayments.amount, installments: salePayments.installments, createdAt: salePayments.createdAt, operatorId: sales.operatorId, terminalId: sales.terminalId }).from(salePayments).innerJoin(sales, eq(sales.id, salePayments.saleId)).where(saleWhere).orderBy(desc(salePayments.createdAt)).limit(1000),
    db.select({ id: saleAdjustments.id, saleId: saleAdjustments.saleId, operation: saleAdjustments.operation, amount: saleAdjustments.amount, reason: saleAdjustments.reason, createdAt: saleAdjustments.createdAt, operatorId: saleAdjustments.operatorId, operatorName: users.name }).from(saleAdjustments).innerJoin(sales, eq(sales.id, saleAdjustments.saleId)).leftJoin(users, eq(users.id, saleAdjustments.operatorId)).where(adjustmentFilters.length ? and(...adjustmentFilters) : undefined).orderBy(desc(saleAdjustments.createdAt)).limit(500),
    db.select({ id: paymentReversals.id, paymentId: paymentReversals.paymentId, method: salePayments.method, paymentAmount: salePayments.amount, amount: paymentReversals.amount, status: paymentReversals.status, reason: paymentReversals.reason, createdAt: paymentReversals.createdAt, saleId: sales.id, operatorId: sales.operatorId }).from(paymentReversals).innerJoin(salePayments, eq(salePayments.id, paymentReversals.paymentId)).innerJoin(sales, eq(sales.id, salePayments.saleId)).where(reversalFilters.length ? and(...reversalFilters) : undefined).orderBy(desc(paymentReversals.createdAt)).limit(500),
    db.select({ id: cashClosureReports.id, cashSessionId: cashClosureReports.cashSessionId, terminalId: cashClosureReports.terminalId, closedBy: cashClosureReports.closedBy, expectedCash: cashClosureReports.expectedCash, expectedDebit: cashClosureReports.expectedDebit, expectedCredit: cashClosureReports.expectedCredit, expectedPix: cashClosureReports.expectedPix, expectedOther: cashClosureReports.expectedOther, countedCash: cashClosureReports.countedCash, countedDebit: cashClosureReports.countedDebit, countedCredit: cashClosureReports.countedCredit, countedPix: cashClosureReports.countedPix, countedOther: cashClosureReports.countedOther, expectedTotal: cashClosureReports.expectedTotal, countedTotal: cashClosureReports.countedTotal, differenceTotal: cashClosureReports.differenceTotal, createdAt: cashClosureReports.createdAt, operatorName: users.name, terminalCode: posTerminals.code }).from(cashClosureReports).leftJoin(users, eq(users.id, cashClosureReports.closedBy)).leftJoin(posTerminals, eq(posTerminals.id, cashClosureReports.terminalId)).where(closureFilters.length ? and(...closureFilters) : undefined).orderBy(desc(cashClosureReports.createdAt)).limit(500),
    db.select({ id: accessAuditLog.id, action: accessAuditLog.action, success: accessAuditLog.success, details: accessAuditLog.details, userId: accessAuditLog.userId, userName: users.name, createdAt: accessAuditLog.createdAt }).from(accessAuditLog).leftJoin(users, eq(users.id, accessAuditLog.userId)).where(and(like(accessAuditLog.action, "pos.%"), ...dateFilters(accessAuditLog.createdAt, input), ...(input.operatorId ? [eq(accessAuditLog.userId, input.operatorId)] : []))).orderBy(desc(accessAuditLog.createdAt)).limit(500),
    db.select({ id: productAuditLog.id, productId: productAuditLog.productId, productTitle: products.title, action: productAuditLog.action, beforeData: productAuditLog.beforeData, afterData: productAuditLog.afterData, actorId: productAuditLog.actorId, actorName: users.name, createdAt: productAuditLog.createdAt }).from(productAuditLog).leftJoin(products, eq(products.id, productAuditLog.productId)).leftJoin(users, eq(users.id, productAuditLog.actorId)).where(and(...dateFilters(productAuditLog.createdAt, input), ...(input.operatorId ? [eq(productAuditLog.actorId, input.operatorId)] : []))).orderBy(desc(productAuditLog.createdAt)).limit(500),
  ]);

  const saleTotal = sumMoney(saleRows.map(row => row.total));
  const salesByOperator = Object.values(saleRows.reduce<Record<string, { operatorId: number; operatorName: string | null; count: number; total: number }>>((acc, row) => { const key = String(row.operatorId); const item = acc[key] ?? { operatorId: row.operatorId, operatorName: row.operatorName, count: 0, total: 0 }; item.count += 1; item.total += Number(row.total); acc[key] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) })).sort((a, b) => b.total - a.total);
  const salesByTerminal = Object.values(saleRows.reduce<Record<string, { terminalId: number; terminalCode: string | null; count: number; total: number }>>((acc, row) => { const key = String(row.terminalId); const item = acc[key] ?? { terminalId: row.terminalId, terminalCode: row.terminalCode, count: 0, total: 0 }; item.count += 1; item.total += Number(row.total); acc[key] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) })).sort((a, b) => b.total - a.total);
  const paymentsByMethod = Object.values(paymentRows.reduce<Record<string, { method: string; count: number; total: number }>>((acc, row) => { const item = acc[row.method] ?? { method: row.method, count: 0, total: 0 }; item.count += 1; item.total += Number(row.amount); acc[row.method] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) })).sort((a, b) => b.total - a.total);
  const installmentSummary = Object.values(paymentRows.filter(row => row.method === "credit").reduce<Record<string, { installments: number; count: number; total: number }>>((acc, row) => { const key = String(row.installments); const item = acc[key] ?? { installments: row.installments, count: 0, total: 0 }; item.count += 1; item.total += Number(row.amount); acc[key] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) })).sort((a, b) => a.installments - b.installments);
  const adjustmentsByOperation = Object.values(adjustmentRows.reduce<Record<string, { operation: string; count: number; total: number }>>((acc, row) => { const item = acc[row.operation] ?? { operation: row.operation, count: 0, total: 0 }; item.count += 1; item.total += Number(row.amount); acc[row.operation] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) }));
  const reversedByPayment = reversalRows.reduce<Record<number, number>>((acc, row) => { acc[row.paymentId] = (acc[row.paymentId] ?? 0) + Number(row.amount); return acc; }, {});
  const financialByMethod = Object.values(paymentRows.reduce<Record<string, { method: string; count: number; gross: number; reversed: number; net: number; reversalCount: number }>>((acc, row) => { const reversed = reversedByPayment[row.id] ?? 0; const item = acc[row.method] ?? { method: row.method, count: 0, gross: 0, reversed: 0, net: 0, reversalCount: 0 }; item.count += 1; item.gross += Number(row.amount); item.reversed += reversed; item.net += Number(row.amount) - reversed; item.reversalCount += reversalRows.filter(reversal => reversal.paymentId === row.id).length; acc[row.method] = item; return acc; }, {})).map(row => ({ ...row, gross: rounded(row.gross), reversed: rounded(row.reversed), net: rounded(row.net) })).sort((a, b) => b.net - a.net);
  const reversalsByStatus = Object.values(reversalRows.reduce<Record<string, { status: string; count: number; total: number }>>((acc, row) => { const item = acc[row.status] ?? { status: row.status, count: 0, total: 0 }; item.count += 1; item.total += Number(row.amount); acc[row.status] = item; return acc; }, {})).map(row => ({ ...row, total: rounded(row.total) })).sort((a, b) => b.total - a.total);
  const closuresByMethod = closureRows.map(row => ({ id: row.id, createdAt: row.createdAt, terminalCode: row.terminalCode, operatorName: row.operatorName, expected: { cash: Number(row.expectedCash), debit: Number(row.expectedDebit), credit: Number(row.expectedCredit), pix: Number(row.expectedPix), other: Number(row.expectedOther) }, counted: { cash: Number(row.countedCash), debit: Number(row.countedDebit), credit: Number(row.countedCredit), pix: Number(row.countedPix), other: Number(row.countedOther) }, expectedTotal: Number(row.expectedTotal), countedTotal: Number(row.countedTotal), differenceTotal: Number(row.differenceTotal) }));
  const dailyMap = new Map<string, { date: string; salesCount: number; grossSales: number; adjustments: number; paymentGross: number; reversals: number }>();
  const daily = (value: Date | string | null | undefined) => { const date = value ? new Date(value).toISOString().slice(0, 10) : "sem-data"; const current = dailyMap.get(date) ?? { date, salesCount: 0, grossSales: 0, adjustments: 0, paymentGross: 0, reversals: 0 }; dailyMap.set(date, current); return current; };
  for (const row of saleRows) { const current = daily(row.createdAt); current.salesCount += 1; current.grossSales += Number(row.total); }
  for (const row of adjustmentRows) daily(row.createdAt).adjustments += Number(row.amount);
  for (const row of paymentRows) daily(row.createdAt).paymentGross += Number(row.amount);
  for (const row of reversalRows) daily(row.createdAt).reversals += Number(row.amount);
  const financialByDay = Array.from(dailyMap.values()).map(row => ({ ...row, grossSales: rounded(row.grossSales), adjustments: rounded(row.adjustments), paymentGross: rounded(row.paymentGross), reversals: rounded(row.reversals), paymentNet: rounded(row.paymentGross - row.reversals) })).sort((a, b) => b.date.localeCompare(a.date));
  const adjustmentTotal = sumMoney(adjustmentRows.map(row => row.amount));
  const financial = { grossSalesTotal: rounded(saleTotal), adjustmentTotal: rounded(adjustmentTotal), netSalesTotal: rounded(saleTotal - adjustmentTotal), paymentGrossTotal: rounded(sumMoney(paymentRows.map(row => row.amount))), paymentReversedTotal: rounded(sumMoney(reversalRows.map(row => row.amount))), paymentNetTotal: rounded(sumMoney(paymentRows.map(row => row.amount)) - sumMoney(reversalRows.map(row => row.amount))), byMethod: financialByMethod, reversalsByStatus, closuresByMethod, byDay: financialByDay };
  const inventoryReversals = inventoryRows.filter(row => { const before = parseJson(row.beforeData); const after = parseJson(row.afterData); return before?.stockTotal !== after?.stockTotal || before?.stockReserved !== after?.stockReserved || before?.stockConsigned !== after?.stockConsigned; }).map(row => ({ ...row, beforeData: undefined, afterData: undefined }));
  return { filters: input, summary: { salesCount: saleRows.length, salesTotal: rounded(saleTotal), netSalesTotal: financial.netSalesTotal, paymentTotal: financial.paymentGrossTotal, closureCount: closureRows.length, differenceTotal: rounded(sumMoney(closureRows.map(row => row.differenceTotal))), adjustmentCount: adjustmentRows.length, reversalCount: reversalRows.length, inventoryReversalCount: inventoryReversals.length, auditCount: auditRows.length }, financial, sales: saleRows, salesByOperator, salesByTerminal, closures: closureRows, paymentsByMethod, installments: installmentSummary, adjustments: adjustmentRows, adjustmentsByOperation, reversals: reversalRows, inventoryReversals, audit: auditRows };
}

export async function getOperationalReportDetails(input: OperationalDetailInput) {
  const db = await requireDb();
  const page = Math.max(1, input.page);
  const pageSize = Math.min(50, Math.max(1, input.pageSize));
  const offset = (page - 1) * pageSize;
  const salesFilters = [...dateFilters(sales.createdAt, input)];
  if (input.operatorId) salesFilters.push(eq(sales.operatorId, input.operatorId));
  if (input.terminalId) salesFilters.push(eq(sales.terminalId, input.terminalId));
  const saleWhere = salesFilters.length ? and(...salesFilters) : undefined;

  if (input.section === "sales") {
    const [items, count] = await Promise.all([
      db.select({ id: sales.id, receiptNumber: sales.receiptNumber, total: sales.total, status: sales.status, createdAt: sales.createdAt, operatorId: sales.operatorId, operatorName: users.name, terminalId: sales.terminalId, terminalCode: posTerminals.code }).from(sales).leftJoin(users, eq(users.id, sales.operatorId)).leftJoin(posTerminals, eq(posTerminals.id, sales.terminalId)).where(saleWhere).orderBy(desc(sales.createdAt), desc(sales.id)).limit(pageSize).offset(offset),
      db.select({ total: sql<number>`count(*)` }).from(sales).where(saleWhere),
    ]);
    return { section: input.section, items, total: Number(count[0]?.total ?? 0), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0]?.total ?? 0) / pageSize)) };
  }

  if (input.section === "adjustments") {
    const filters = [...dateFilters(saleAdjustments.createdAt, input)];
    if (input.operatorId) filters.push(eq(saleAdjustments.operatorId, input.operatorId));
    if (input.terminalId) filters.push(eq(sales.terminalId, input.terminalId));
    const where = filters.length ? and(...filters) : undefined;
    const [items, count] = await Promise.all([
      db.select({ id: saleAdjustments.id, saleId: saleAdjustments.saleId, operation: saleAdjustments.operation, amount: saleAdjustments.amount, reason: saleAdjustments.reason, createdAt: saleAdjustments.createdAt, operatorId: saleAdjustments.operatorId, operatorName: users.name }).from(saleAdjustments).innerJoin(sales, eq(sales.id, saleAdjustments.saleId)).leftJoin(users, eq(users.id, saleAdjustments.operatorId)).where(where).orderBy(desc(saleAdjustments.createdAt), desc(saleAdjustments.id)).limit(pageSize).offset(offset),
      db.select({ total: sql<number>`count(*)` }).from(saleAdjustments).innerJoin(sales, eq(sales.id, saleAdjustments.saleId)).where(where),
    ]);
    return { section: input.section, items, total: Number(count[0]?.total ?? 0), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0]?.total ?? 0) / pageSize)) };
  }

  if (input.section === "reversals") {
    const filters = [...dateFilters(paymentReversals.createdAt, input)];
    if (input.operatorId) filters.push(eq(sales.operatorId, input.operatorId));
    if (input.terminalId) filters.push(eq(sales.terminalId, input.terminalId));
    const where = filters.length ? and(...filters) : undefined;
    const [items, count] = await Promise.all([
      db.select({ id: paymentReversals.id, paymentId: paymentReversals.paymentId, method: salePayments.method, amount: paymentReversals.amount, status: paymentReversals.status, reason: paymentReversals.reason, createdAt: paymentReversals.createdAt, saleId: sales.id, operatorId: sales.operatorId }).from(paymentReversals).innerJoin(salePayments, eq(salePayments.id, paymentReversals.paymentId)).innerJoin(sales, eq(sales.id, salePayments.saleId)).where(where).orderBy(desc(paymentReversals.createdAt), desc(paymentReversals.id)).limit(pageSize).offset(offset),
      db.select({ total: sql<number>`count(*)` }).from(paymentReversals).innerJoin(salePayments, eq(salePayments.id, paymentReversals.paymentId)).innerJoin(sales, eq(sales.id, salePayments.saleId)).where(where),
    ]);
    return { section: input.section, items, total: Number(count[0]?.total ?? 0), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0]?.total ?? 0) / pageSize)) };
  }

  const filters = [...dateFilters(accessAuditLog.createdAt, input), like(accessAuditLog.action, "pos.%")];
  if (input.operatorId) filters.push(eq(accessAuditLog.userId, input.operatorId));
  const where = and(...filters);
  const [items, count] = await Promise.all([
    db.select({ id: accessAuditLog.id, action: accessAuditLog.action, success: accessAuditLog.success, details: accessAuditLog.details, userId: accessAuditLog.userId, userName: users.name, createdAt: accessAuditLog.createdAt }).from(accessAuditLog).leftJoin(users, eq(users.id, accessAuditLog.userId)).where(where).orderBy(desc(accessAuditLog.createdAt), desc(accessAuditLog.id)).limit(pageSize).offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(accessAuditLog).where(where),
  ]);
  return { section: input.section, items, total: Number(count[0]?.total ?? 0), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0]?.total ?? 0) / pageSize)) };
}
