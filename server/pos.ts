import { and, eq, inArray, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { cashClosureReports, cashSessions, paymentReversals, salePayments, sales, posTerminals } from "../drizzle/schema";
import { getDb } from "./db";
import { writeAccessAudit } from "./users";

export const CASH_HEARTBEAT_INTERVAL_SECONDS = 20;
export const CASH_HEARTBEAT_TIMEOUT_SECONDS = 90;
export const CASH_PAYMENT_METHODS = ["cash", "debit", "credit", "pix", "other"] as const;
export type CashPaymentMethod = (typeof CASH_PAYMENT_METHODS)[number];
export type CashPaymentCount = Partial<Record<CashPaymentMethod, number | string>>;

function cents(value: number | string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe valores de fechamento válidos." });
  return Math.round(parsed * 100);
}

function moneyFromCents(value: number) {
  return (value / 100).toFixed(2);
}

export function calculateCashClosureTotals(
  openingAmount: number | string,
  payments: Array<{ id: number; method: CashPaymentMethod; amount: number | string }>,
  reversals: Array<{ paymentId: number; amount: number | string }>,
) {
  const expected = Object.fromEntries(CASH_PAYMENT_METHODS.map(method => [method, 0])) as Record<CashPaymentMethod, number>;
  expected.cash = cents(openingAmount);
  for (const payment of payments) expected[payment.method] += cents(payment.amount);
  for (const reversal of reversals) {
    const payment = payments.find(item => item.id === reversal.paymentId);
    if (payment) expected[payment.method] -= cents(reversal.amount);
  }
  const total = CASH_PAYMENT_METHODS.reduce((sum, method) => sum + expected[method], 0);
  return { ...Object.fromEntries(CASH_PAYMENT_METHODS.map(method => [method, moneyFromCents(expected[method])])), total: moneyFromCents(total) } as Record<CashPaymentMethod, string> & { total: string };
}

export function calculateCountedTotals(counted: CashPaymentCount) {
  const values = Object.fromEntries(CASH_PAYMENT_METHODS.map(method => [method, moneyFromCents(cents(counted[method] ?? 0))])) as Record<CashPaymentMethod, string>;
  const total = CASH_PAYMENT_METHODS.reduce((sum, method) => sum + cents(values[method]), 0);
  return { ...values, total: moneyFromCents(total) } as Record<CashPaymentMethod, string> & { total: string };
}

export function assertCashCloseAccess(openedBy: number, actorId: number, isAdmin = false) {
  if (!isAdmin && openedBy !== actorId) throw new TRPCError({ code: "FORBIDDEN", message: "A sessão de caixa pertence a outro operador." });
}

export function assertCashOpenAllowed(terminalActive: boolean, terminalHasOpenSession: boolean, operatorHasOpenSession: boolean) {
  if (!terminalActive) throw new TRPCError({ code: "NOT_FOUND", message: "Terminal ativo não encontrado." });
  if (terminalHasOpenSession) throw new TRPCError({ code: "CONFLICT", message: "Este terminal já possui um caixa aberto." });
  if (operatorHasOpenSession) throw new TRPCError({ code: "CONFLICT", message: "Este operador já possui um caixa aberto em outro terminal." });
}

export function assertFreshCashHeartbeat(lastHeartbeatAt: Date | null, now = Date.now()) {
  if (!lastHeartbeatAt || now - lastHeartbeatAt.getTime() > CASH_HEARTBEAT_TIMEOUT_SECONDS * 1000) {
    throw new TRPCError({ code: "CONFLICT", message: "A sessão de caixa expirou. Atualize o PDV ou reabra a sessão." });
  }
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db;
}

function isHeartbeatFresh(lastHeartbeatAt: Date | null) {
  return Boolean(lastHeartbeatAt && Date.now() - lastHeartbeatAt.getTime() <= CASH_HEARTBEAT_TIMEOUT_SECONDS * 1000);
}

function amount(value: number | string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um valor de caixa válido." });
  return parsed.toFixed(2);
}

export async function listTerminals(input: { page: number; pageSize: number; status: "all" | "active" | "inactive" }) {
  const db = await requireDb();
  const page = Math.max(1, input.page);
  const pageSize = Math.min(50, Math.max(1, input.pageSize));
  const where = input.status === "all" ? undefined : eq(posTerminals.status, input.status);
  const [rows, totalRows] = await Promise.all([
    db.select().from(posTerminals).where(where).orderBy(posTerminals.name).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)` }).from(posTerminals).where(where),
  ]);
  const openSessions = rows.length ? await db.select().from(cashSessions).where(and(eq(cashSessions.status, "open"), inArray(cashSessions.terminalId, rows.map(row => row.id)))) : [];
  return {
    items: rows.map(terminal => {
      const session = openSessions.find(item => item.terminalId === terminal.id) ?? null;
      return { ...terminal, openSession: session ? { ...session, heartbeatFresh: isHeartbeatFresh(session.lastHeartbeatAt) } : null };
    }),
    total: Number(totalRows[0]?.total ?? 0), page, pageSize,
    totalPages: Math.max(1, Math.ceil(Number(totalRows[0]?.total ?? 0) / pageSize)),
  };
}

export async function createTerminal(input: { code: string; name: string; location?: string | null }, actorId: number) {
  const db = await requireDb();
  const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "-");
  if (!code) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um código de terminal válido." });
  try {
    const result = await db.insert(posTerminals).values({ code, name: input.name.trim(), location: input.location?.trim() || null, createdBy: actorId });
    const terminalId = Number(result[0].insertId);
    await writeAccessAudit({ userId: actorId, action: "pos.terminal_created", success: true, details: { terminalId, code } });
    return { id: terminalId, code };
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "ER_DUP_ENTRY") throw new TRPCError({ code: "CONFLICT", message: "Já existe um terminal com este código." });
    throw error;
  }
}

export async function updateTerminalStatus(terminalId: number, status: "active" | "inactive", actorId: number) {
  const db = await requireDb();
  if (status === "inactive") {
    const open = await db.select({ id: cashSessions.id }).from(cashSessions).where(and(eq(cashSessions.terminalId, terminalId), eq(cashSessions.status, "open"))).limit(1);
    if (open[0]) throw new TRPCError({ code: "CONFLICT", message: "Feche o caixa antes de inativar o terminal." });
  }
  const result = await db.update(posTerminals).set({ status }).where(eq(posTerminals.id, terminalId));
  if ((result[0] as { affectedRows?: number } | undefined)?.affectedRows !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "Terminal não encontrado." });
  await writeAccessAudit({ userId: actorId, action: `pos.terminal_${status}`, success: true, details: { terminalId } });
  return { success: true } as const;
}

export async function openCash(input: { terminalId: number; openingAmount: number | string }, actorId: number) {
  const db = await requireDb();
  const terminal = await db.select().from(posTerminals).where(and(eq(posTerminals.id, input.terminalId), eq(posTerminals.status, "active"))).limit(1);
  const existing = await db.select({ id: cashSessions.id }).from(cashSessions).where(and(eq(cashSessions.terminalId, input.terminalId), eq(cashSessions.status, "open"))).limit(1);
  const operatorSession = await db.select({ id: cashSessions.id }).from(cashSessions).where(and(eq(cashSessions.openedBy, actorId), eq(cashSessions.status, "open"))).limit(1);
  assertCashOpenAllowed(Boolean(terminal[0]), Boolean(existing[0]), Boolean(operatorSession[0]));
  const sessionKey = randomBytes(32).toString("base64url");
  const result = await db.insert(cashSessions).values({ terminalId: input.terminalId, openedBy: actorId, sessionKey, openingAmount: amount(input.openingAmount), lastHeartbeatAt: new Date() });
  const sessionId = Number(result[0].insertId);
  await writeAccessAudit({ userId: actorId, action: "pos.cash_opened", success: true, details: { sessionId, terminalId: input.terminalId } });
  return { sessionId, sessionKey };
}

export async function heartbeatCash(input: { sessionId: number; sessionKey: string }, actorId: number) {
  const db = await requireDb();
  const current = await db.select({ id: cashSessions.id, openedBy: cashSessions.openedBy, status: cashSessions.status }).from(cashSessions).where(and(eq(cashSessions.id, input.sessionId), eq(cashSessions.sessionKey, input.sessionKey))).limit(1);
  if (!current[0] || current[0].status !== "open") throw new TRPCError({ code: "CONFLICT", message: "A sessão de caixa não está aberta." });
  if (current[0].openedBy !== actorId) throw new TRPCError({ code: "FORBIDDEN", message: "A sessão de caixa pertence a outro operador." });
  const heartbeatAt = new Date();
  await db.update(cashSessions).set({ lastHeartbeatAt: heartbeatAt }).where(and(eq(cashSessions.id, input.sessionId), eq(cashSessions.status, "open"), eq(cashSessions.openedBy, actorId)));
  return { success: true, heartbeatAt, timeoutSeconds: CASH_HEARTBEAT_TIMEOUT_SECONDS } as const;
}

export async function closeCash(input: { sessionId: number; closingAmount?: number | string; countedPayments?: CashPaymentCount; closingNotes?: string | null }, actorId: number, isAdmin = false) {
  const db = await requireDb();
  const current = await db.select().from(cashSessions).where(and(eq(cashSessions.id, input.sessionId), eq(cashSessions.status, "open"))).limit(1);
  if (!current[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Caixa aberto não encontrado." });
  assertCashCloseAccess(current[0].openedBy, actorId, isAdmin);
  const payments = await db.select({ id: salePayments.id, method: salePayments.method, amount: salePayments.amount }).from(salePayments).innerJoin(sales, eq(salePayments.saleId, sales.id)).where(eq(sales.cashSessionId, input.sessionId));
  const paymentIds = payments.map(payment => payment.id);
  const reversals = paymentIds.length ? await db.select({ paymentId: paymentReversals.paymentId, amount: paymentReversals.amount }).from(paymentReversals).where(inArray(paymentReversals.paymentId, paymentIds)) : [];
  const expected = calculateCashClosureTotals(current[0].openingAmount, payments, reversals);
  const counted = calculateCountedTotals(input.countedPayments ?? { cash: input.closingAmount ?? 0 });
  const difference = moneyFromCents(cents(counted.total) - cents(expected.total));
  const closure = await db.transaction(async tx => {
    await tx.insert(cashClosureReports).values({
      cashSessionId: input.sessionId,
      terminalId: current[0].terminalId,
      closedBy: actorId,
      expectedCash: expected.cash,
      expectedDebit: expected.debit,
      expectedCredit: expected.credit,
      expectedPix: expected.pix,
      expectedOther: expected.other,
      expectedTotal: expected.total,
      countedCash: counted.cash,
      countedDebit: counted.debit,
      countedCredit: counted.credit,
      countedPix: counted.pix,
      countedOther: counted.other,
      countedTotal: counted.total,
      differenceTotal: difference,
      closingNotes: input.closingNotes?.trim() || null,
    });
    await tx.update(cashSessions).set({ status: "closed", closedBy: actorId, closingAmount: counted.cash, closingNotes: input.closingNotes?.trim() || null, closedAt: new Date() }).where(and(eq(cashSessions.id, input.sessionId), eq(cashSessions.status, "open")));
    return { expected, counted, difference };
  });
  await writeAccessAudit({ userId: actorId, action: "pos.cash_closed", success: true, details: { sessionId: input.sessionId, terminalId: current[0].terminalId } });
  await writeAccessAudit({ userId: actorId, action: "pos.cash_closure_reported", success: true, details: { sessionId: input.sessionId, difference: closure.difference } });
  return { success: true, sessionId: input.sessionId, ...closure } as const;
}

export async function getCashClosureReport(sessionId: number) {
  const db = await requireDb();
  const report = await db.select().from(cashClosureReports).where(eq(cashClosureReports.cashSessionId, sessionId)).limit(1);
  if (!report[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Relatório de fechamento não encontrado." });
  return report[0];
}
