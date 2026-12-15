import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, like, or, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  accessAuditLog,
  operatorInvites,
  permissions,
  profiles,
  profilePermissions,
  userProfiles,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";

export const DEFAULT_PERMISSIONS = [
  { code: "catalog.read", label: "Consultar catálogo", module: "Catálogo" },
  { code: "catalog.write", label: "Cadastrar e editar produtos", module: "Catálogo" },
  { code: "stock.read", label: "Consultar estoque", module: "Estoque" },
  { code: "stock.write", label: "Movimentar estoque", module: "Estoque" },
  { code: "users.read", label: "Consultar usuários e perfis", module: "Acesso" },
  { code: "users.profiles.manage", label: "Criar e atribuir perfis", module: "Acesso" },
  { code: "users.invites.manage", label: "Gerenciar convites", module: "Acesso" },
  { code: "pos.open", label: "Abrir e fechar caixa", module: "PDV" },
  { code: "pos.terminals.read", label: "Consultar terminais", module: "PDV" },
  { code: "pos.cash.open", label: "Abrir caixa", module: "PDV" },
  { code: "pos.cash.close", label: "Fechar caixa", module: "PDV" },
  { code: "pos.sell", label: "Registrar vendas", module: "PDV" },
  { code: "pos.adjust", label: "Cancelar, estornar, devolver e trocar vendas", module: "PDV" },
  { code: "pos.manage", label: "Gerenciar terminais", module: "PDV" },
  { code: "reports.read", label: "Consultar relatórios", module: "Relatórios" },
  { code: "users.manage", label: "Gerenciar usuários e perfis", module: "Acesso" },
  { code: "audit.read", label: "Consultar auditorias", module: "Acesso" },
];

const DEFAULT_PROFILES = [
  { code: "administrator", name: "Administrador", description: "Acesso administrativo completo." },
  { code: "operator", name: "Operador de PDV", description: "Operação de vendas e consulta de estoque." },
  { code: "auditor", name: "Auditor", description: "Consulta de relatórios e registros de auditoria." },
];

const DEFAULT_PROFILE_PERMISSIONS: Record<string, string[]> = {
  administrator: DEFAULT_PERMISSIONS.map(permission => permission.code),
  operator: ["catalog.read", "stock.read", "pos.terminals.read", "pos.cash.open", "pos.cash.close", "pos.sell", "pos.adjust"],
  auditor: ["catalog.read", "stock.read", "reports.read", "audit.read"],
};

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db;
}

export async function ensureAccessCatalog() {
  const db = await requireDb();
  await db.insert(permissions).values(DEFAULT_PERMISSIONS).onDuplicateKeyUpdate({ set: { label: sql`label`, module: sql`module` } });
  await db.insert(profiles).values(DEFAULT_PROFILES).onDuplicateKeyUpdate({ set: { name: sql`name`, description: sql`description` } });

  const [admin] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.code, "administrator")).limit(1);
  if (admin) {
    const permissionRows = await db.select({ id: permissions.id, code: permissions.code }).from(permissions);
    for (const profile of DEFAULT_PROFILES) {
      const [profileRow] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.code, profile.code)).limit(1);
      if (!profileRow) continue;
      const allowedCodes = DEFAULT_PROFILE_PERMISSIONS[profile.code] ?? [];
      const profilePermissionRows = permissionRows.filter(permission => allowedCodes.includes(permission.code));
      if (profilePermissionRows.length > 0) {
        await db.insert(profilePermissions).values(profilePermissionRows.map(permission => ({ profileId: profileRow.id, permissionId: permission.id }))).onDuplicateKeyUpdate({ set: { profileId: sql`profileId` } });
      }
    }
  }
}

function auditDetails(details: Record<string, unknown>) {
  return JSON.stringify(details);
}

export async function writeAccessAudit(input: {
  userId?: number | null;
  action: string;
  success: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: Record<string, unknown>;
}) {
  const db = await requireDb();
  await db.insert(accessAuditLog).values({
    userId: input.userId ?? null,
    action: input.action,
    success: input.success ? 1 : 0,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    details: auditDetails(input.details ?? {}),
  });
}

export async function claimPendingInvite(userId: number, email: string | null | undefined) {
  if (!email) return;
  const db = await requireDb();
  const normalizedEmail = email.trim().toLowerCase();
  const pending = await db.select().from(operatorInvites).where(and(
    eq(operatorInvites.email, normalizedEmail),
    isNull(operatorInvites.usedAt),
    isNull(operatorInvites.revokedAt),
    gt(operatorInvites.expiresAt, new Date()),
  )).orderBy(desc(operatorInvites.createdAt)).limit(1);
  const invite = pending[0];
  if (!invite) return;

  await db.transaction(async tx => {
    await tx.insert(userProfiles).values({ userId, profileId: invite.profileId, assignedBy: invite.invitedBy }).onDuplicateKeyUpdate({ set: { assignedBy: invite.invitedBy } });
    await tx.update(operatorInvites).set({ usedAt: new Date() }).where(eq(operatorInvites.id, invite.id));
    await tx.insert(accessAuditLog).values({
      userId,
      action: "invite.accepted",
      success: 1,
      ipAddress: null,
      userAgent: null,
      details: auditDetails({ inviteId: invite.id, profileId: invite.profileId }),
    });
  });
}

export async function getUserAccessSummary(userId: number) {
  const db = await requireDb();
  const profileRows = await db.select({ id: profiles.id, code: profiles.code, name: profiles.name, description: profiles.description })
    .from(userProfiles)
    .innerJoin(profiles, eq(userProfiles.profileId, profiles.id))
    .where(eq(userProfiles.userId, userId));
  const permissionRows = profileRows.length === 0 ? [] : await db.select({ code: permissions.code, label: permissions.label, module: permissions.module })
    .from(userProfiles)
    .innerJoin(profilePermissions, eq(userProfiles.profileId, profilePermissions.profileId))
    .innerJoin(permissions, eq(profilePermissions.permissionId, permissions.id))
    .where(eq(userProfiles.userId, userId));
  return { profiles: profileRows, permissions: permissionRows };
}

export async function listUsers(input: { page: number; pageSize: number; search?: string; status?: "all" | "active" | "suspended" }) {
  const db = await requireDb();
  const filters = [];
  if (input.search?.trim()) {
    const pattern = `%${input.search.trim()}%`;
    filters.push(or(like(users.name, pattern), like(users.email, pattern), like(users.openId, pattern)));
  }
  if (input.status && input.status !== "all") filters.push(eq(users.status, input.status));
  const where = filters.length ? and(...filters) : undefined;
  const page = Math.max(1, input.page);
  const pageSize = Math.min(50, Math.max(1, input.pageSize));
  const offset = (page - 1) * pageSize;
  const [rows, totalRows] = await Promise.all([
    db.select({ id: users.id, openId: users.openId, name: users.name, email: users.email, loginMethod: users.loginMethod, role: users.role, status: users.status, createdAt: users.createdAt, lastSignedIn: users.lastSignedIn }).from(users).where(where).orderBy(desc(users.lastSignedIn), desc(users.id)).limit(pageSize).offset(offset),
    db.select({ total: sql<number>`count(*)` }).from(users).where(where),
  ]);
  const userIds = rows.map(row => row.id);
  const assignments = userIds.length === 0 ? [] : await db.select({ userId: userProfiles.userId, profileId: profiles.id, profileName: profiles.name, profileCode: profiles.code }).from(userProfiles).innerJoin(profiles, eq(userProfiles.profileId, profiles.id)).where(inArray(userProfiles.userId, userIds));
  const profilesByUser = new Map<number, typeof assignments>();
  for (const assignment of assignments) profilesByUser.set(assignment.userId, [...(profilesByUser.get(assignment.userId) ?? []), assignment]);
  const total = Number(totalRows[0]?.total ?? 0);
  return { items: rows.map(row => ({ ...row, profiles: profilesByUser.get(row.id) ?? [] })), total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function listProfiles() {
  const db = await requireDb();
  await ensureAccessCatalog();
  const rows = await db.select().from(profiles).orderBy(profiles.name);
  const permissionRows = await db.select({ profileId: profilePermissions.profileId, code: permissions.code, label: permissions.label, module: permissions.module }).from(profilePermissions).innerJoin(permissions, eq(profilePermissions.permissionId, permissions.id));
  return rows.map(profile => ({ ...profile, permissions: permissionRows.filter(permission => permission.profileId === profile.id) }));
}

export async function listPermissionCatalog() {
  const db = await requireDb();
  await ensureAccessCatalog();
  return db.select().from(permissions).orderBy(permissions.module, permissions.label);
}

export async function createProfile(input: { name: string; code: string; description?: string | null; permissionCodes: string[] }, actorId: number) {
  const db = await requireDb();
  const code = input.code.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  if (!code) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um código de perfil válido." });
  try {
    return await db.transaction(async tx => {
      const result = await tx.insert(profiles).values({ name: input.name.trim(), code, description: input.description?.trim() || null });
      const profileId = Number(result[0].insertId);
      const permissionRows = input.permissionCodes.length === 0 ? [] : await tx.select({ id: permissions.id }).from(permissions).where(inArray(permissions.code, input.permissionCodes));
      if (permissionRows.length) await tx.insert(profilePermissions).values(permissionRows.map(permission => ({ profileId, permissionId: permission.id }))).onDuplicateKeyUpdate({ set: { profileId: sql`profileId` } });
      await tx.insert(accessAuditLog).values({ userId: actorId, action: "profile.created", success: 1, details: auditDetails({ profileId, code }), ipAddress: null, userAgent: null });
      return { id: profileId, code };
    });
  } catch (error) {
    if ((error as { code?: string } | null)?.code === "ER_DUP_ENTRY") throw new TRPCError({ code: "CONFLICT", message: "Já existe um perfil com este código." });
    throw error;
  }
}

export async function updateUserStatus(userId: number, status: "active" | "suspended", actorId: number) {
  const db = await requireDb();
  if (userId === actorId && status === "suspended") throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode suspender a própria conta." });
  const result = await db.update(users).set({ status }).where(eq(users.id, userId));
  const affected = (result[0] as { affectedRows?: number } | undefined)?.affectedRows ?? 0;
  if (affected !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "Usuário não encontrado." });
  await writeAccessAudit({ userId: actorId, action: `user.${status}`, success: true, details: { targetUserId: userId } });
  return { success: true } as const;
}

export async function assignUserProfile(userId: number, profileId: number, actorId: number) {
  const db = await requireDb();
  const profile = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.id, profileId)).limit(1);
  if (!profile[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Perfil não encontrado." });
  await db.transaction(async tx => {
    await tx.delete(userProfiles).where(eq(userProfiles.userId, userId));
    await tx.insert(userProfiles).values({ userId, profileId, assignedBy: actorId });
    await tx.insert(accessAuditLog).values({ userId: actorId, action: "user.profile_assigned", success: 1, details: auditDetails({ targetUserId: userId, profileId }), ipAddress: null, userAgent: null });
  });
  return { success: true } as const;
}

export async function createOperatorInvite(input: { email: string; profileId: number; expiresInDays: number }, actorId: number) {
  const db = await requireDb();
  const email = input.email.trim().toLowerCase();
  const profile = await db.select({ id: profiles.id, name: profiles.name }).from(profiles).where(eq(profiles.id, input.profileId)).limit(1);
  if (!profile[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Perfil não encontrado." });
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + Math.min(30, Math.max(1, input.expiresInDays)) * 24 * 60 * 60 * 1000);
  const result = await db.insert(operatorInvites).values({ email, tokenHash, profileId: input.profileId, invitedBy: actorId, expiresAt });
  const inviteId = Number(result[0].insertId);
  await writeAccessAudit({ userId: actorId, action: "invite.created", success: true, details: { inviteId, email, profileId: input.profileId } });
  return { inviteId, email, profileName: profile[0].name, token, expiresAt };
}

export async function listPendingInvites() {
  const db = await requireDb();
  return db.select({ id: operatorInvites.id, email: operatorInvites.email, expiresAt: operatorInvites.expiresAt, createdAt: operatorInvites.createdAt, profileName: profiles.name }).from(operatorInvites).innerJoin(profiles, eq(operatorInvites.profileId, profiles.id)).where(and(isNull(operatorInvites.usedAt), isNull(operatorInvites.revokedAt), gt(operatorInvites.expiresAt, new Date()))).orderBy(desc(operatorInvites.createdAt)).limit(20);
}

export async function revokeOperatorInvite(inviteId: number, actorId: number) {
  const db = await requireDb();
  const result = await db.update(operatorInvites).set({ revokedAt: new Date() }).where(and(eq(operatorInvites.id, inviteId), isNull(operatorInvites.usedAt), isNull(operatorInvites.revokedAt)));
  const affected = (result[0] as { affectedRows?: number } | undefined)?.affectedRows ?? 0;
  if (affected !== 1) throw new TRPCError({ code: "NOT_FOUND", message: "Convite pendente não encontrado ou já encerrado." });
  await writeAccessAudit({ userId: actorId, action: "invite.revoked", success: true, details: { inviteId } });
  return { success: true } as const;
}
