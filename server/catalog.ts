import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { productAuditLog, products, type InsertProduct, type Product } from "../drizzle/schema";
import { getDb } from "./db";

export type CatalogListInput = {
  page: number;
  pageSize: number;
  search?: string;
  category?: string;
  availability?: "all" | "available" | "inactive";
  consignedOnly?: boolean;
};

type ProductValues = Omit<InsertProduct, "id" | "createdAt" | "updatedAt">;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, character => `\\${character}`);
}

function asMoney(value: number | string | null | undefined, scale: number) {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Informe valores monetários válidos." });
  }
  return parsed.toFixed(scale);
}

function asStock(value: number | string | null | undefined) {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Informe quantidades inteiras e não negativas." });
  }
  return parsed;
}

function normalizeText(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function toProductView(product: Product) {
  const total = product.stockTotal;
  const reserved = product.stockReserved;
  const consigned = product.stockConsigned;
  return {
    ...product,
    stockAvailable: Math.max(0, total - reserved - consigned),
  };
}

function productSnapshot(product: Product) {
  return JSON.stringify(toProductView(product));
}

function buildValues(input: {
  title: string;
  author?: string | null;
  publisher?: string | null;
  category?: string | null;
  thematicArea?: string | null;
  bookProfile?: string | null;
  isbn?: string | null;
  ean?: string | null;
  sku?: string | null;
  barcode?: string | null;
  acquisitionCost?: number | string | null;
  salePrice: number | string;
  stockTotal?: number | string | null;
  stockReserved?: number | string | null;
  stockConsigned?: number | string | null;
  origin?: string | null;
  location?: string | null;
  availability?: "available" | "inactive";
  createdBy?: number;
}): ProductValues {
  const stockTotal = asStock(input.stockTotal);
  const stockReserved = asStock(input.stockReserved);
  const stockConsigned = asStock(input.stockConsigned);

  if (stockReserved + stockConsigned > stockTotal) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Estoque reservado e consignado não podem superar o estoque total.",
    });
  }

  return {
    title: input.title.trim(),
    author: normalizeText(input.author),
    publisher: normalizeText(input.publisher),
    category: normalizeText(input.category),
    thematicArea: normalizeText(input.thematicArea),
    bookProfile: normalizeText(input.bookProfile),
    isbn: normalizeText(input.isbn),
    ean: normalizeText(input.ean),
    sku: normalizeText(input.sku),
    barcode: normalizeText(input.barcode),
    acquisitionCost: asMoney(input.acquisitionCost, 3),
    salePrice: asMoney(input.salePrice, 2),
    stockTotal,
    stockReserved,
    stockConsigned,
    origin: normalizeText(input.origin),
    location: normalizeText(input.location),
    availability: input.availability ?? "available",
    createdBy: input.createdBy,
  };
}

function buildWhere(input: CatalogListInput) {
  const filters = [];
  const search = input.search?.trim();

  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    filters.push(or(
      like(products.title, pattern),
      like(products.author, pattern),
      like(products.publisher, pattern),
      like(products.isbn, pattern),
      like(products.ean, pattern),
      like(products.sku, pattern),
      like(products.barcode, pattern),
    ));
  }

  if (input.category && input.category !== "all") {
    filters.push(eq(products.category, input.category));
  }
  if (input.availability && input.availability !== "all") {
    filters.push(eq(products.availability, input.availability));
  }
  if (input.consignedOnly) {
    filters.push(sql`${products.stockConsigned} > 0`);
  }

  return filters.length > 0 ? and(...filters) : undefined;
}

export async function listProducts(input: CatalogListInput) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });

  const page = Math.max(1, input.page);
  const pageSize = Math.min(50, Math.max(1, input.pageSize));
  const where = buildWhere(input);
  const offset = (page - 1) * pageSize;

  const [items, countResult] = await Promise.all([
    db.select().from(products).where(where).orderBy(desc(products.updatedAt), desc(products.id)).limit(pageSize).offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(products).where(where),
  ]);

  const total = Number(countResult[0]?.total ?? 0);
  return {
    items: items.map(toProductView),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getCatalogStats() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });

  const [productCount, stockResult, availableResult, consignedResult] = await Promise.all([
    db.select({ total: sql<number>`count(*)` }).from(products),
    db.select({ total: sql<number>`coalesce(sum(${products.stockTotal}), 0)` }).from(products),
    db.select({ total: sql<number>`coalesce(sum(${products.stockTotal} - ${products.stockReserved} - ${products.stockConsigned}), 0)` }).from(products),
    db.select({ total: sql<number>`coalesce(sum(${products.stockConsigned}), 0)` }).from(products),
  ]);

  return {
    totalProducts: Number(productCount[0]?.total ?? 0),
    totalStock: Number(stockResult[0]?.total ?? 0),
    availableStock: Number(availableResult[0]?.total ?? 0),
    consignedStock: Number(consignedResult[0]?.total ?? 0),
  };
}

export async function createProduct(input: Parameters<typeof buildValues>[0], actorId: number) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  const values = buildValues({ ...input, createdBy: actorId });

  try {
    return await db.transaction(async tx => {
      const result = await tx.insert(products).values(values);
      const productId = Number(result[0].insertId);
      const created = await tx.select().from(products).where(eq(products.id, productId)).limit(1);
      if (!created[0]) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Produto não foi persistido." });
      await tx.insert(productAuditLog).values({
        productId,
        actorId,
        action: "created",
        beforeData: null,
        afterData: productSnapshot(created[0]),
      });
      return toProductView(created[0]);
    });
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    const code = (error as { code?: unknown } | null)?.code;
    if (code === "ER_DUP_ENTRY") {
      throw new TRPCError({ code: "CONFLICT", message: "O SKU informado já está cadastrado." });
    }
    throw error;
  }
}

export async function updateProduct(input: Parameters<typeof buildValues>[0] & { id: number }, actorId: number) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  const current = await db.select().from(products).where(eq(products.id, input.id)).limit(1);
  if (!current[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Produto não encontrado." });

  const values = buildValues({ ...input, createdBy: current[0].createdBy ?? actorId });
  try {
    return await db.transaction(async tx => {
      await tx.update(products).set(values).where(eq(products.id, input.id));
      const updated = await tx.select().from(products).where(eq(products.id, input.id)).limit(1);
      if (!updated[0]) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Produto não foi atualizado." });
      await tx.insert(productAuditLog).values({
        productId: input.id,
        actorId,
        action: "updated",
        beforeData: productSnapshot(current[0]),
        afterData: productSnapshot(updated[0]),
      });
      return toProductView(updated[0]);
    });
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    const code = (error as { code?: unknown } | null)?.code;
    if (code === "ER_DUP_ENTRY") {
      throw new TRPCError({ code: "CONFLICT", message: "O SKU informado já está cadastrado." });
    }
    throw error;
  }
}

export async function deleteHomologationProduct(productId: number, actorId: number) {
  if (productId !== 30001) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "A limpeza controlada aceita exclusivamente o produto de homologação ID 30001." });
  }
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  const current = await db.select().from(products).where(eq(products.id, 30001)).limit(1);
  if (!current[0]) return { deleted: false, productId: 30001 };
  if (!current[0].title.startsWith("HOMOLOGAÇÃO FEPI - Produto de teste")) {
    throw new TRPCError({ code: "CONFLICT", message: "O ID 30001 não corresponde ao produto de homologação esperado; limpeza interrompida." });
  }
  await db.transaction(async tx => {
    await tx.delete(products).where(eq(products.id, 30001));
    await tx.insert(productAuditLog).values({
      productId: 30001,
      actorId,
      action: "deleted",
      beforeData: productSnapshot(current[0]),
      afterData: JSON.stringify({ deleted: true, productId: 30001 }),
    });
  });
  return { deleted: true, productId: 30001 };
}
