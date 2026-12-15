import {
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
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
  passwordHash: varchar("passwordHash", { length: 128 }),
  passwordSalt: varchar("passwordSalt", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  status: mysqlEnum("status", ["active", "suspended"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const profiles = mysqlTable("profiles", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  description: varchar("description", { length: 255 }),
  isSystem: int("isSystem").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const permissions = mysqlTable("permissions", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 100 }).notNull().unique(),
  label: varchar("label", { length: 160 }).notNull(),
  module: varchar("module", { length: 80 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const profilePermissions = mysqlTable("profile_permissions", {
  profileId: int("profileId").notNull(),
  permissionId: int("permissionId").notNull(),
}, table => [primaryKey({ columns: [table.profileId, table.permissionId] })]);

export const userProfiles = mysqlTable("user_profiles", {
  userId: int("userId").notNull(),
  profileId: int("profileId").notNull(),
  assignedBy: int("assignedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [primaryKey({ columns: [table.userId, table.profileId] }), index("user_profiles_user_idx").on(table.userId)]);

export const operatorInvites = mysqlTable("operator_invites", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  profileId: int("profileId").notNull(),
  invitedBy: int("invitedBy").notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    usedAt: timestamp("usedAt"),
    revokedAt: timestamp("revokedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("operator_invites_email_idx").on(table.email)]);

export const accessAuditLog = mysqlTable("access_audit_log", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId"),
  action: varchar("action", { length: 80 }).notNull(),
  success: int("success").notNull(),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: varchar("userAgent", { length: 512 }),
  details: text("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("access_audit_user_idx").on(table.userId), index("access_audit_created_idx").on(table.createdAt)]);

export const authSessions = mysqlTable("auth_sessions", {
  id: int("id").autoincrement().primaryKey(),
  sessionKey: varchar("sessionKey", { length: 64 }).notNull().unique(),
  userId: int("userId").notNull(),
  deviceId: varchar("deviceId", { length: 128 }).notNull(),
  deviceLabel: varchar("deviceLabel", { length: 160 }),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: varchar("userAgent", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  revokedAt: timestamp("revokedAt"),
  revokedReason: varchar("revokedReason", { length: 120 }),
}, table => [index("auth_sessions_user_idx").on(table.userId), index("auth_sessions_active_idx").on(table.userId, table.revokedAt, table.expiresAt)]);

export const posTerminals = mysqlTable("pos_terminals", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  location: varchar("location", { length: 160 }),
  status: mysqlEnum("status", ["active", "inactive"]).default("active").notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("pos_terminals_status_idx").on(table.status)]);

export const cashSessions = mysqlTable("cash_sessions", {
  id: int("id").autoincrement().primaryKey(),
  terminalId: int("terminalId").notNull(),
  openedBy: int("openedBy").notNull(),
  sessionKey: varchar("sessionKey", { length: 64 }).notNull().unique(),
  openingAmount: decimal("openingAmount", { precision: 12, scale: 2 }).notNull(),
  openedAt: timestamp("openedAt").defaultNow().notNull(),
  lastHeartbeatAt: timestamp("lastHeartbeatAt").defaultNow().notNull(),
  status: mysqlEnum("status", ["open", "closed"]).default("open").notNull(),
  closedBy: int("closedBy"),
  closingAmount: decimal("closingAmount", { precision: 12, scale: 2 }),
  closedAt: timestamp("closedAt"),
  closingNotes: text("closingNotes"),
}, table => [index("cash_sessions_terminal_idx").on(table.terminalId), index("cash_sessions_status_idx").on(table.status)]);

export const cashClosureReports = mysqlTable("cash_closure_reports", {
  id: int("id").autoincrement().primaryKey(),
  cashSessionId: int("cashSessionId").notNull().unique(),
  terminalId: int("terminalId").notNull(),
  closedBy: int("closedBy").notNull(),
  expectedCash: decimal("expectedCash", { precision: 12, scale: 2 }).notNull(),
  expectedDebit: decimal("expectedDebit", { precision: 12, scale: 2 }).notNull(),
  expectedCredit: decimal("expectedCredit", { precision: 12, scale: 2 }).notNull(),
  expectedPix: decimal("expectedPix", { precision: 12, scale: 2 }).notNull(),
  expectedOther: decimal("expectedOther", { precision: 12, scale: 2 }).notNull(),
  expectedTotal: decimal("expectedTotal", { precision: 12, scale: 2 }).notNull(),
  countedCash: decimal("countedCash", { precision: 12, scale: 2 }).notNull(),
  countedDebit: decimal("countedDebit", { precision: 12, scale: 2 }).notNull(),
  countedCredit: decimal("countedCredit", { precision: 12, scale: 2 }).notNull(),
  countedPix: decimal("countedPix", { precision: 12, scale: 2 }).notNull(),
  countedOther: decimal("countedOther", { precision: 12, scale: 2 }).notNull(),
  countedTotal: decimal("countedTotal", { precision: 12, scale: 2 }).notNull(),
  differenceTotal: decimal("differenceTotal", { precision: 12, scale: 2 }).notNull(),
  closingNotes: text("closingNotes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("cash_closure_terminal_idx").on(table.terminalId), index("cash_closure_closed_by_idx").on(table.closedBy)]);

export const sales = mysqlTable("sales", {
  id: int("id").autoincrement().primaryKey(),
  receiptNumber: varchar("receiptNumber", { length: 40 }).notNull().unique(),
  idempotencyKey: varchar("idempotencyKey", { length: 100 }).notNull().unique(),
  terminalId: int("terminalId").notNull(),
  cashSessionId: int("cashSessionId").notNull(),
  operatorId: int("operatorId").notNull(),
  customerName: varchar("customerName", { length: 160 }),
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 12, scale: 2 }).notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["completed", "cancelled", "partially_refunded", "refunded"]).default("completed").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("sales_cash_session_idx").on(table.cashSessionId), index("sales_operator_idx").on(table.operatorId), index("sales_created_idx").on(table.createdAt)]);

export const saleItems = mysqlTable("sale_items", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  productId: int("productId").notNull(),
  titleSnapshot: varchar("titleSnapshot", { length: 255 }).notNull(),
  unitPrice: decimal("unitPrice", { precision: 12, scale: 2 }).notNull(),
  quantity: int("quantity").notNull(),
  lineTotal: decimal("lineTotal", { precision: 12, scale: 2 }).notNull(),
}, table => [index("sale_items_sale_idx").on(table.saleId), index("sale_items_product_idx").on(table.productId)]);

export const salePayments = mysqlTable("sale_payments", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  method: mysqlEnum("method", ["cash", "debit", "credit", "pix", "other"]).notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  installments: int("installments").default(1).notNull(),
  authorizationCode: varchar("authorizationCode", { length: 120 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("sale_payments_sale_idx").on(table.saleId)]);

export const paymentReversals = mysqlTable("payment_reversals", {
  id: int("id").autoincrement().primaryKey(),
  paymentId: int("paymentId").notNull(),
  adjustmentId: int("adjustmentId"),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum("status", ["pending_provider", "completed", "failed"]).default("pending_provider").notNull(),
  providerReference: varchar("providerReference", { length: 160 }),
  reason: varchar("reason", { length: 500 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("payment_reversals_payment_idx").on(table.paymentId), index("payment_reversals_adjustment_idx").on(table.adjustmentId)]);

export const saleAdjustments = mysqlTable("sale_adjustments", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  idempotencyKey: varchar("idempotencyKey", { length: 100 }).notNull().unique(),
  operation: mysqlEnum("operation", ["cancel", "refund", "return", "exchange"]).notNull(),
  operatorId: int("operatorId").notNull(),
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  reason: varchar("reason", { length: 500 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [index("sale_adjustments_sale_idx").on(table.saleId), index("sale_adjustments_operator_idx").on(table.operatorId)]);

export const saleAdjustmentItems = mysqlTable("sale_adjustment_items", {
  id: int("id").autoincrement().primaryKey(),
  adjustmentId: int("adjustmentId").notNull(),
  saleItemId: int("saleItemId"),
  productId: int("productId").notNull(),
  titleSnapshot: varchar("titleSnapshot", { length: 255 }).notNull(),
  quantity: int("quantity").notNull(),
  unitPrice: decimal("unitPrice", { precision: 12, scale: 2 }).notNull(),
  direction: mysqlEnum("direction", ["returned", "replacement"]).notNull(),
}, table => [index("sale_adjustment_items_adjustment_idx").on(table.adjustmentId), index("sale_adjustment_items_product_idx").on(table.productId)]);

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
    action: varchar("action", { length: 20 }).notNull(),
    beforeData: text("beforeData"),
    afterData: text("afterData").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("product_audit_product_idx").on(table.productId),
    index("product_audit_actor_idx").on(table.actorId),
  ],
);

export const productImportReports = mysqlTable(
  "product_import_reports",
  {
    id: int("id").autoincrement().primaryKey(),
    actorId: int("actorId").notNull(),
    sourceName: varchar("sourceName", { length: 255 }),
    createdCount: int("createdCount").default(0).notNull(),
    updatedCount: int("updatedCount").default(0).notNull(),
    ignoredCount: int("ignoredCount").default(0).notNull(),
    errorCount: int("errorCount").default(0).notNull(),
    details: text("details").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("product_import_reports_actor_idx").on(table.actorId), index("product_import_reports_created_idx").on(table.createdAt)],
);

export const institutionSettings = mysqlTable("institution_settings", {
  id: int("id").autoincrement().primaryKey(),
  legalName: varchar("legalName", { length: 255 }).notNull(),
  tradeName: varchar("tradeName", { length: 255 }),
  cnpj: varchar("cnpj", { length: 14 }).notNull().unique(),
  cpf: varchar("cpf", { length: 11 }),
  cep: varchar("cep", { length: 8 }),
  street: varchar("street", { length: 255 }),
  number: varchar("number", { length: 20 }),
  complement: varchar("complement", { length: 120 }),
  neighborhood: varchar("neighborhood", { length: 120 }),
  city: varchar("city", { length: 120 }),
  state: varchar("state", { length: 2 }),
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 320 }),
  website: varchar("website", { length: 255 }),
  instagram: varchar("instagram", { length: 120 }),
  createdBy: int("createdBy"),
  updatedBy: int("updatedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [index("institution_settings_cnpj_idx").on(table.cnpj)]);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type InsertProduct = typeof products.$inferInsert;
export type ProductAuditLog = typeof productAuditLog.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
export type Permission = typeof permissions.$inferSelect;
export type OperatorInvite = typeof operatorInvites.$inferSelect;
export type AccessAuditLog = typeof accessAuditLog.$inferSelect;
export type AuthSession = typeof authSessions.$inferSelect;
export type PosTerminal = typeof posTerminals.$inferSelect;
export type CashSession = typeof cashSessions.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type SaleItem = typeof saleItems.$inferSelect;
export type SalePayment = typeof salePayments.$inferSelect;
export type PaymentReversal = typeof paymentReversals.$inferSelect;
export type SaleAdjustment = typeof saleAdjustments.$inferSelect;
export type SaleAdjustmentItem = typeof saleAdjustmentItems.$inferSelect;
export type InstitutionSettings = typeof institutionSettings.$inferSelect;
export type InsertInstitutionSettings = typeof institutionSettings.$inferInsert;
