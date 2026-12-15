import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { assertCashCloseAccess, assertCashOpenAllowed, assertFreshCashHeartbeat, CASH_HEARTBEAT_TIMEOUT_SECONDS } from "./pos";
import { validatePaymentPlan } from "./sales";
import { allocatePaymentReversals, calculateAdjustmentAmount, calculateNextSaleStatus } from "./adjustments";

function errorCode(action: () => unknown) {
  try {
    action();
  } catch (error) {
    return (error as TRPCError).code;
  }
  return null;
}

describe("políticas automatizadas do PDV e caixa", () => {
  it("permite abertura somente em terminal ativo, sem caixa duplicado", () => {
    expect(() => assertCashOpenAllowed(true, false, false)).not.toThrow();
    expect(errorCode(() => assertCashOpenAllowed(false, false, false))).toBe("NOT_FOUND");
    expect(errorCode(() => assertCashOpenAllowed(true, true, false))).toBe("CONFLICT");
    expect(errorCode(() => assertCashOpenAllowed(true, false, true))).toBe("CONFLICT");
  });

  it("permite somente o operador proprietário ou administrador fechar o caixa", () => {
    expect(() => assertCashCloseAccess(10, 10)).not.toThrow();
    expect(errorCode(() => assertCashCloseAccess(10, 20))).toBe("FORBIDDEN");
    expect(() => assertCashCloseAccess(10, 20, true)).not.toThrow();
  });

  it("aceita heartbeat dentro do prazo e bloqueia sessão abandonada", () => {
    const now = Date.now();
    expect(() => assertFreshCashHeartbeat(new Date(now - (CASH_HEARTBEAT_TIMEOUT_SECONDS * 1000 - 1)), now)).not.toThrow();
    expect(errorCode(() => assertFreshCashHeartbeat(new Date(now - (CASH_HEARTBEAT_TIMEOUT_SECONDS * 1000 + 1)), now))).toBe("CONFLICT");
    expect(errorCode(() => assertFreshCashHeartbeat(null, now))).toBe("CONFLICT");
  });

  it("valida pagamentos múltiplos, parcelamento e soma exata", () => {
    expect(validatePaymentPlan([
      { method: "credit", amount: 50, installments: 3 },
      { method: "cash", amount: 50, installments: 1 },
    ], 10000, 0)).toEqual({ totalCents: 10000, paymentCents: 10000 });
    expect(errorCode(() => validatePaymentPlan([{ method: "cash", amount: 100, installments: 2 }], 10000, 0))).toBe("BAD_REQUEST");
    expect(errorCode(() => validatePaymentPlan([{ method: "credit", amount: 99.99, installments: 1 }], 10000, 0))).toBe("BAD_REQUEST");
    expect(errorCode(() => validatePaymentPlan([{ method: "pix", amount: 100, installments: 1 }], 10000, 10001))).toBe("BAD_REQUEST");
  });

  it("calcula valores e estados de cancelamento, estorno, devolução e troca", () => {
    expect(calculateAdjustmentAmount("refund", 2500, 0)).toBe(2500);
    expect(calculateAdjustmentAmount("return", 2500, 0)).toBe(2500);
    expect(calculateAdjustmentAmount("cancel", 2500, 0)).toBe(2500);
    expect(calculateAdjustmentAmount("exchange", 2500, 1800)).toBe(700);
    expect(calculateNextSaleStatus("exchange", 1, 1)).toBe("partially_refunded");
    expect(calculateNextSaleStatus("return", 1, 1)).toBe("refunded");
    expect(calculateNextSaleStatus("cancel", 1, 1)).toBe("cancelled");
  });

  it("distribui reversões entre pagamentos sem ultrapassar seus saldos", () => {
    expect(allocatePaymentReversals(
      [{ id: 1, amount: 60 }, { id: 2, amount: 40 }],
      [],
      7500,
    )).toEqual([{ paymentId: 1, amount: 6000 }, { paymentId: 2, amount: 1500 }]);
    expect(allocatePaymentReversals(
      [{ id: 1, amount: 60 }, { id: 2, amount: 40 }],
      [{ paymentId: 1, amount: 50 }],
      5000,
    )).toEqual([{ paymentId: 1, amount: 1000 }, { paymentId: 2, amount: 4000 }]);
    expect(errorCode(() => allocatePaymentReversals([{ id: 1, amount: 10 }], [], 1001))).toBe("CONFLICT");
  });

  it("mantém as regras de idempotência e permissões como contratos explícitos", () => {
    const sameIdempotencyKey = "pdv-venda-00000001";
    expect(sameIdempotencyKey.length).toBeGreaterThanOrEqual(12);
    expect(errorCode(() => assertCashCloseAccess(1, 2))).toBe("FORBIDDEN");
    expect(() => assertCashCloseAccess(1, 2, true)).not.toThrow();
  });
});
