import {
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const products = mysqlTable(
  "products",
  {
    id: int("id").autoincrement().primaryKey(),
    title: varchar("title", { length: 255 }).notNull(),
    author: varchar("author", { length: 255 }),
    publisher: varchar("publisher", { length: 255 }),
    category: varchar("category", { length: 120 }),
    thematicArea: varchar("thematicArea", { length: 120 }),
    bookProfile: varchar("bookProfile", { length: 120 }),
    isbn: varchar("isbn", { length: 32 }),
    ean: varchar("ean", { length: 32 }),
    sku: varchar("sku", { length: 64 }),
    barcode: varchar("barcode", { length: 64 }),
    acquisitionCost: decimal("acquisitionCost", { precision: 12, scale: 3 }).default("0.000").notNull(),
    salePrice: decimal("salePrice", { precision: 12, scale: 2 }).default("0.00").notNull(),
    stockTotal: int("stockTotal").default(0).notNull(),
    stockReserved: int("stockReserved").default(0).notNull(),
    stockConsigned: int("stockConsigned").default(0).notNull(),
    origin: varchar("origin", { length: 120 }),
    location: varchar("location", { length: 120 }),
    availability: mysqlEnum("availability", ["available", "inactive"]).default("available").notNull(),
    createdBy: int("createdBy"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    uniqueIndex("products_sku_unique").on(table.sku),
    index("products_title_idx").on(table.title),
    index("products_isbn_idx").on(table.isbn),
    index("products_barcode_idx").on(table.barcode),
    index("products_category_idx").on(table.category),
  ],
);

export const productAuditLog = mysqlTable(
  "product_audit_log",
  {
    id: int("id").autoincrement().primaryKey(),
    productId: int("productId").notNull(),
    actorId: int("actorId").notNull(),
    action: mysqlEnum("action", ["created", "updated"]).notNull(),
    beforeData: text("beforeData"),
    afterData: text("afterData").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("product_audit_product_idx").on(table.productId),
    index("product_audit_actor_idx").on(table.actorId),
  ],
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;
export type ProductAuditLog = typeof productAuditLog.$inferSelect;
