import { and, desc, eq, gte, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { cashSessions, institutionSettings, paymentReversals, posTerminals, products, saleItems, salePayments, sales, users } from "../drizzle/schema";
import { getDb } from "./db";
import { writeAccessAudit } from "./users";
import { assertFreshCashHeartbeat } from "./pos";

export type SaleInput = {
  terminalId: number;
  cashSessionId: number;
  idempotencyKey: string;
  customerName?: string | null;
  discount?: number;
  items: Array<{ productId: number; quantity: number }>;
  payments: Array<{ method: "cash" | "debit" | "credit" | "pix" | "other"; amount: number; installments?: number; authorizationCode?: string | null }>;
};

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db;
}

function cents(value: number) {
  if (!Number.isFinite(value) || value < 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe valores monetários válidos." });
  return Math.round(value * 100);
}

function money(value: number) {
  return (value / 100).toFixed(2);
}

export function validatePaymentPlan(payments: SaleInput["payments"], subtotalCents: number, discountCents: number) {
  for (const payment of payments) {
    const installments = payment.installments ?? 1;
    if (!Number.isInteger(installments) || installments < 1 || installments > 24) throw new TRPCError({ code: "BAD_REQUEST", message: "O parcelamento deve estar entre 1 e 24 parcelas." });
    if (installments > 1 && payment.method !== "credit") throw new TRPCError({ code: "BAD_REQUEST", message: "Somente crédito pode ser parcelado nesta etapa." });
  }
  if (discountCents > subtotalCents) throw new TRPCError({ code: "BAD_REQUEST", message: "O desconto não pode superar o subtotal." });
  const totalCents = subtotalCents - discountCents;
  const paymentCents = payments.reduce((sum, payment) => sum + cents(payment.amount), 0);
  if (paymentCents !== totalCents) throw new TRPCError({ code: "BAD_REQUEST", message: "A soma dos pagamentos deve ser igual ao total da venda." });
  return { totalCents, paymentCents };
}

function receiptNumber() {
  return `RG-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createSale(input: SaleInput, operatorId: number) {
  const db = await requireDb();
  const key = input.idempotencyKey.trim();
  if (key.length < 12 || key.length > 100) throw new TRPCError({ code: "BAD_REQUEST", message: "A chave de venda é inválida." });
  if (!input.items.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Adicione ao menos um item." });
  if (!input.payments.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe ao menos um pagamento." });

  const existing = await db.select({ id: sales.id, receiptNumber: sales.receiptNumber }).from(sales).where(eq(sales.idempotencyKey, key)).limit(1);
  if (existing[0]) return { saleId: existing[0].id, receiptNumber: existing[0].receiptNumber, alreadyProcessed: true };

  const session = await db.select({ id: cashSessions.id, terminalId: cashSessions.terminalId, openedBy: cashSessions.openedBy }).from(cashSessions).where(and(eq(cashSessions.id, input.cashSessionId), eq(cashSessions.terminalId, input.terminalId), eq(cashSessions.status, "open"))).limit(1);
  if (!session[0]) throw new TRPCError({ code: "CONFLICT", message: "Abra o caixa correto antes de registrar a venda." });
  if (session[0].openedBy !== operatorId) throw new TRPCError({ code: "FORBIDDEN", message: "A sessão de caixa está vinculada a outro operador." });
  const freshSession = await db.select({ lastHeartbeatAt: cashSessions.lastHeartbeatAt }).from(cashSessions).where(eq(cashSessions.id, input.cashSessionId)).limit(1);
  assertFreshCashHeartbeat(freshSession[0]?.lastHeartbeatAt ?? null);

  const quantities = new Map<number, number>();
  for (const item of input.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new TRPCError({ code: "BAD_REQUEST", message: "As quantidades devem ser inteiras e positivas." });
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  const discountCents = cents(input.discount ?? 0);
  try {
    return await db.transaction(async tx => {
      const itemRows: Array<{ productId: number; titleSnapshot: string; unitPrice: number; quantity: number; lineTotal: number }> = [];
      let subtotalCents = 0;
      for (const [productId, quantity] of quantities) {
        const product = await tx.select().from(products).where(eq(products.id, productId)).limit(1);
        if (!product[0] || product[0].availability !== "available") throw new TRPCError({ code: "NOT_FOUND", message: "Um dos produtos não está disponível." });
        const available = product[0].stockTotal - product[0].stockReserved - product[0].stockConsigned;
        if (available < quantity) throw new TRPCError({ code: "CONFLICT", message: `Estoque insuficiente para ${product[0].title}.` });
        const unitPrice = cents(Number(product[0].salePrice));
        const lineTotal = unitPrice * quantity;
        subtotalCents += lineTotal;
        const updateResult = await tx.update(products).set({ stockTotal: sql`${products.stockTotal} - ${quantity}` }).where(and(eq(products.id, productId), gte(products.stockTotal, quantity)));
        if ((updateResult[0] as { affectedRows?: number } | undefined)?.affectedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: `O estoque de ${product[0].title} mudou. Consulte novamente.` });
        itemRows.push({ productId, titleSnapshot: product[0].title, unitPrice, quantity, lineTotal });
      }
      const { totalCents } = validatePaymentPlan(input.payments, subtotalCents, discountCents);
      const receipt = receiptNumber();
      const saleResult = await tx.insert(sales).values({ receiptNumber: receipt, idempotencyKey: key, terminalId: input.terminalId, cashSessionId: input.cashSessionId, operatorId, customerName: input.customerName?.trim() || null, subtotal: money(subtotalCents), discount: money(discountCents), total: money(totalCents) });
      const saleId = Number(saleResult[0].insertId);
      await tx.insert(saleItems).values(itemRows.map(item => ({ saleId, productId: item.productId, titleSnapshot: item.titleSnapshot, unitPrice: money(item.unitPrice), quantity: item.quantity, lineTotal: money(item.lineTotal) })));
      await tx.insert(salePayments).values(input.payments.map(payment => ({ saleId, method: payment.method, amount: money(cents(payment.amount)), installments: payment.installments ?? 1, authorizationCode: payment.authorizationCode?.trim() || null })));
      await writeAccessAudit({ userId: operatorId, action: "pos.sale_completed", success: true, details: { saleId, receiptNumber: receipt, total: money(totalCents) } });
      return { saleId, receiptNumber: receipt, alreadyProcessed: false };
    });
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    if ((error as { code?: string } | null)?.code === "ER_DUP_ENTRY") {
      const duplicate = await db.select({ id: sales.id, receiptNumber: sales.receiptNumber }).from(sales).where(eq(sales.idempotencyKey, key)).limit(1);
      if (duplicate[0]) return { saleId: duplicate[0].id, receiptNumber: duplicate[0].receiptNumber, alreadyProcessed: true };
    }
    throw error;
  }
}

export async function getSaleReceipt(saleId: number) {
  const db = await requireDb();
  const saleResult = await db.select({
    sale: sales,
    operator: { id: users.id, name: users.name, email: users.email },
    terminal: { id: posTerminals.id, code: posTerminals.code, name: posTerminals.name },
  }).from(sales)
    .leftJoin(users, eq(users.id, sales.operatorId))
    .leftJoin(posTerminals, eq(posTerminals.id, sales.terminalId))
    .where(eq(sales.id, saleId)).limit(1);
  if (!saleResult[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Venda não encontrada." });
  const [items, payments, reversals, institution] = await Promise.all([
    db.select().from(saleItems).where(eq(saleItems.saleId, saleId)),
    db.select().from(salePayments).where(eq(salePayments.saleId, saleId)),
    db.select().from(paymentReversals).innerJoin(salePayments, eq(paymentReversals.paymentId, salePayments.id)).where(eq(salePayments.saleId, saleId)),
    db.select().from(institutionSettings).limit(1),
  ]);
  return { sale: saleResult[0].sale, operator: saleResult[0].operator, terminal: saleResult[0].terminal, institution: institution[0] ?? null, items, payments, reversals };
}

export async function listRecentSales(input: { page: number; pageSize: number }) {
  const db = await requireDb();
  const page = Math.max(1, input.page);
  const pageSize = Math.min(50, Math.max(1, input.pageSize));
  const [items, count] = await Promise.all([
    db.select().from(sales).orderBy(desc(sales.createdAt), desc(sales.id)).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)` }).from(sales),
  ]);
  return { items, total: Number(count[0]?.total ?? 0), page, pageSize, totalPages: Math.max(1, Math.ceil(Number(count[0]?.total ?? 0) / pageSize)) };
}
