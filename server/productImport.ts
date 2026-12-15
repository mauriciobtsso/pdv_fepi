import { and, eq, or } from "drizzle-orm";
import { productAuditLog, products } from "../drizzle/schema";
import { getDb } from "./db";
import { persistImportReport } from "./reports";

export type ProductImportRow = {
  barcode?: unknown; title?: unknown; acquisitionCost?: unknown; salePrice?: unknown; stockTotal?: unknown;
  publisher?: unknown; category?: unknown; origin?: unknown; sku?: unknown; ean?: unknown; isbn?: unknown; availability?: unknown;
};

function text(value: unknown): string | null { const result = String(value ?? "").trim(); return result || null; }
function number(value: unknown, fallback = 0): number { const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(",", ".")); return Number.isFinite(parsed) ? parsed : fallback; }
function code(value: unknown): string | null { const result = text(value)?.replace(/\s+/g, "") ?? null; return result || null; }

export async function importProducts(rows: ProductImportRow[], actorId: number, sourceName?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível.");
  const report = { created: 0, updated: 0, ignored: 0, errors: [] as Array<{ row: number; message: string }> };
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    try {
      const barcode = code(row.barcode); const ean = code(row.ean); const isbn = code(row.isbn); const sku = code(row.sku);
      const stable = barcode || ean || isbn || sku;
      const title = text(row.title);
      if (!stable) { report.ignored++; report.errors.push({ row: index + 2, message: "Sem código de barras, EAN, ISBN ou SKU estável." }); continue; }
      if (!title) { report.ignored++; report.errors.push({ row: index + 2, message: "Descrição/título vazio." }); continue; }
      const matches = await db.select().from(products).where(or(eq(products.barcode, stable), eq(products.ean, stable), eq(products.isbn, stable), eq(products.sku, stable))).limit(2);
      const existing = matches[0];
      const data = { title, publisher: text(row.publisher), category: text(row.category), isbn, ean, sku, barcode, acquisitionCost: number(row.acquisitionCost).toFixed(3), salePrice: number(row.salePrice).toFixed(2), stockTotal: Math.max(0, Math.trunc(number(row.stockTotal))), origin: text(row.origin) || "MarketUP", availability: String(row.availability ?? "available") === "inactive" ? "inactive" as const : "available" as const, createdBy: actorId };
      if (existing) {
        await db.update(products).set(data).where(eq(products.id, existing.id));
        await db.insert(productAuditLog).values({ productId: existing.id, actorId, action: "updated", beforeData: JSON.stringify(existing), afterData: JSON.stringify({ ...existing, ...data }) });
        report.updated++;
      } else {
        const [created] = await db.insert(products).values(data);
        const id = Number(created.insertId);
        await db.insert(productAuditLog).values({ productId: id, actorId, action: "created", afterData: JSON.stringify({ ...data, id }) });
        report.created++;
      }
    } catch (error) {
      report.errors.push({ row: index + 2, message: error instanceof Error ? error.message : "Erro de importação." });
    }
  }
  const reportId = await persistImportReport({ ...report, actorId, sourceName });
  return { ...report, reportId };
}
