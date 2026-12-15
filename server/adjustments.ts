import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { paymentReversals, products, saleAdjustmentItems, saleAdjustments, saleItems, salePayments, sales } from "../drizzle/schema";
import { getDb } from "./db";
import { writeAccessAudit } from "./users";

export type AdjustmentInput = {
  saleId: number;
  idempotencyKey: string;
  operation: "cancel" | "refund" | "return" | "exchange";
  reason: string;
  items?: Array<{ saleItemId: number; quantity: number }>;
  replacementItems?: Array<{ productId: number; quantity: number }>;
};

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db;
}

function money(cents: number) { return (cents / 100).toFixed(2); }
function toCents(value: number | string) { return Math.round(Number(value) * 100); }

export function calculateAdjustmentAmount(operation: AdjustmentInput["operation"], returnedCents: number, replacementCents: number) {
  return operation === "exchange" ? returnedCents - replacementCents : returnedCents;
}

export function calculateNextSaleStatus(operation: AdjustmentInput["operation"], adjustedQuantity: number, totalQuantity: number) {
  return operation === "cancel" || (adjustedQuantity >= totalQuantity && operation !== "exchange")
    ? (operation === "cancel" ? "cancelled" : "refunded")
    : "partially_refunded";
}

export function allocatePaymentReversals(
  payments: Array<{ id: number; amount: number | string }>,
  priorReversals: Array<{ paymentId: number; amount: number | string }>,
  financialAmount: number,
) {
  let remaining = financialAmount;
  const allocations: Array<{ paymentId: number; amount: number }> = [];
  for (const payment of payments) {
    if (remaining <= 0) break;
    const reversed = priorReversals.filter(reversal => reversal.paymentId === payment.id).reduce((sum, reversal) => sum + toCents(reversal.amount), 0);
    const available = Math.max(0, toCents(payment.amount) - reversed);
    const reversalAmount = Math.min(available, remaining);
    if (reversalAmount > 0) {
      allocations.push({ paymentId: payment.id, amount: reversalAmount });
      remaining -= reversalAmount;
    }
  }
  if (remaining > 0) throw new TRPCError({ code: "CONFLICT", message: "Não há saldo financeiro disponível para esta reversão." });
  return allocations;
}

export async function createSaleAdjustment(input: AdjustmentInput, operatorId: number) {
  const db = await requireDb();
  const key = input.idempotencyKey.trim();
  const reason = input.reason.trim();
  if (key.length < 12 || key.length > 100) throw new TRPCError({ code: "BAD_REQUEST", message: "A chave da operação é inválida." });
  if (reason.length < 5) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um motivo com pelo menos cinco caracteres." });

  const existing = await db.select({ id: saleAdjustments.id, saleId: saleAdjustments.saleId }).from(saleAdjustments).where(eq(saleAdjustments.idempotencyKey, key)).limit(1);
  if (existing[0]) return { adjustmentId: existing[0].id, saleId: existing[0].saleId, alreadyProcessed: true };

  const result = await db.transaction(async tx => {
    const sale = await tx.select().from(sales).where(eq(sales.id, input.saleId)).limit(1);
    if (!sale[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Venda não encontrada." });
    if (sale[0].status === "cancelled" || sale[0].status === "refunded") throw new TRPCError({ code: "CONFLICT", message: "Esta venda já foi encerrada para ajustes." });

    const originalItems = await tx.select().from(saleItems).where(eq(saleItems.saleId, input.saleId));
    const adjustmentRows = await tx.select({ saleItemId: saleAdjustmentItems.saleItemId, quantity: saleAdjustmentItems.quantity }).from(saleAdjustmentItems).innerJoin(saleAdjustments, eq(saleAdjustmentItems.adjustmentId, saleAdjustments.id)).where(and(eq(saleAdjustments.saleId, input.saleId), eq(saleAdjustmentItems.direction, "returned")));
    const alreadyReturned = new Map<number, number>();
    for (const row of adjustmentRows) if (row.saleItemId) alreadyReturned.set(row.saleItemId, (alreadyReturned.get(row.saleItemId) ?? 0) + row.quantity);

    const requested = input.operation === "cancel" ? originalItems.map(item => ({ saleItemId: item.id, quantity: item.quantity - (alreadyReturned.get(item.id) ?? 0) })).filter(item => item.quantity > 0) : (input.items ?? []);
    if (!requested.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Selecione ao menos um item para a operação." });
    const uniqueRequested = new Map<number, number>();
    for (const item of requested) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new TRPCError({ code: "BAD_REQUEST", message: "As quantidades devem ser inteiras e positivas." });
      uniqueRequested.set(item.saleItemId, (uniqueRequested.get(item.saleItemId) ?? 0) + item.quantity);
    }

    const returnedLines: Array<{ saleItemId: number; productId: number; titleSnapshot: string; quantity: number; unitPrice: string }> = [];
    let returnedCents = 0;
    for (const [saleItemId, quantity] of uniqueRequested) {
      const item = originalItems.find(row => row.id === saleItemId);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item de venda não encontrado." });
      const availableToAdjust = item.quantity - (alreadyReturned.get(saleItemId) ?? 0);
      if (quantity > availableToAdjust) throw new TRPCError({ code: "CONFLICT", message: `A quantidade de ${item.titleSnapshot} supera o saldo disponível para ajuste.` });
      returnedCents += toCents(item.unitPrice) * quantity;
      returnedLines.push({ saleItemId, productId: item.productId, titleSnapshot: item.titleSnapshot, quantity, unitPrice: item.unitPrice });
    }

    const replacementLines: Array<{ productId: number; titleSnapshot: string; quantity: number; unitPrice: string }> = [];
    let replacementCents = 0;
    if (input.operation === "exchange") {
      if (!input.replacementItems?.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe os itens de reposição da troca." });
      const replacementQuantities = new Map<number, number>();
      for (const item of input.replacementItems) replacementQuantities.set(item.productId, (replacementQuantities.get(item.productId) ?? 0) + item.quantity);
      for (const [productId, quantity] of replacementQuantities) {
        if (!Number.isInteger(quantity) || quantity < 1) throw new TRPCError({ code: "BAD_REQUEST", message: "As quantidades de reposição devem ser inteiras e positivas." });
        const product = await tx.select().from(products).where(eq(products.id, productId)).limit(1);
        if (!product[0] || product[0].availability !== "available") throw new TRPCError({ code: "NOT_FOUND", message: "Produto de reposição não disponível." });
        const available = product[0].stockTotal - product[0].stockReserved - product[0].stockConsigned;
        if (available < quantity) throw new TRPCError({ code: "CONFLICT", message: `Estoque insuficiente para ${product[0].title}.` });
        replacementCents += toCents(product[0].salePrice) * quantity;
        replacementLines.push({ productId, titleSnapshot: product[0].title, quantity, unitPrice: product[0].salePrice });
      }
    }

    for (const line of returnedLines) {
      await tx.update(products).set({ stockTotal: sql`${products.stockTotal} + ${line.quantity}` }).where(eq(products.id, line.productId));
    }
    for (const line of replacementLines) {
      const updateResult = await tx.update(products).set({ stockTotal: sql`${products.stockTotal} - ${line.quantity}` }).where(and(eq(products.id, line.productId), gte(products.stockTotal, line.quantity)));
      if ((updateResult[0] as { affectedRows?: number } | undefined)?.affectedRows !== 1) throw new TRPCError({ code: "CONFLICT", message: `O estoque de ${line.titleSnapshot} mudou. Consulte novamente.` });
    }

    const adjustmentAmount = calculateAdjustmentAmount(input.operation, returnedCents, replacementCents);
    const adjustmentInsert = await tx.insert(saleAdjustments).values({ saleId: input.saleId, idempotencyKey: key, operation: input.operation, operatorId, amount: money(adjustmentAmount), reason });
    const adjustmentId = Number(adjustmentInsert[0].insertId);
    const adjustmentItems = [
      ...returnedLines.map(line => ({ adjustmentId, saleItemId: line.saleItemId, productId: line.productId, titleSnapshot: line.titleSnapshot, quantity: line.quantity, unitPrice: line.unitPrice, direction: "returned" as const })),
      ...replacementLines.map(line => ({ adjustmentId, saleItemId: null, productId: line.productId, titleSnapshot: line.titleSnapshot, quantity: line.quantity, unitPrice: line.unitPrice, direction: "replacement" as const })),
    ];
    await tx.insert(saleAdjustmentItems).values(adjustmentItems);
    const financialAmount = Math.max(0, adjustmentAmount);
    if (financialAmount > 0) {
      const payments = await tx.select().from(salePayments).where(eq(salePayments.saleId, input.saleId));
      const paymentIds = payments.map(payment => payment.id);
      const priorReversals = paymentIds.length ? await tx.select().from(paymentReversals).where(inArray(paymentReversals.paymentId, paymentIds)) : [];
      const allocations = allocatePaymentReversals(payments, priorReversals, financialAmount);
      const reversalRows = allocations.map(allocation => ({ paymentId: allocation.paymentId, adjustmentId, amount: money(allocation.amount), status: "pending_provider" as const, providerReference: null, reason }));
      if (reversalRows.length) await tx.insert(paymentReversals).values(reversalRows);
    }
    const adjustedQuantity = [...alreadyReturned.values()].reduce((sum, value) => sum + value, 0) + returnedLines.reduce((sum, line) => sum + line.quantity, 0);
    const totalQuantity = originalItems.reduce((sum, item) => sum + item.quantity, 0);
    const nextStatus = calculateNextSaleStatus(input.operation, adjustedQuantity, totalQuantity);
    await tx.update(sales).set({ status: nextStatus }).where(eq(sales.id, input.saleId));
    return { adjustmentId, saleId: input.saleId, amount: money(adjustmentAmount), alreadyProcessed: false };
  });

  await writeAccessAudit({ userId: operatorId, action: `pos.sale_${input.operation}`, success: true, details: { saleId: result.saleId, adjustmentId: result.adjustmentId, amount: result.amount } });
  return result;
}
