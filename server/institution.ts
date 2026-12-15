import { desc, eq } from "drizzle-orm";
import { accessAuditLog, institutionSettings, type InsertInstitutionSettings } from "../drizzle/schema";
import { getDb } from "./db";
import { formatCep, formatCnpj, formatPhone, isValidBrazilianPhone, isValidCep, isValidCnpj, normalizeCep, normalizeCnpj, normalizeCpf, normalizePhone } from "./brazil";

export type InstitutionInput = {
  legalName: string;
  tradeName?: string | null;
  cnpj: string;
  cpf?: string | null;
  cep?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  instagram?: string | null;
};

function clean(value: string | null | undefined): string | null {
  const result = value?.trim();
  return result ? result : null;
}

export function validateInstitution(input: InstitutionInput): InsertInstitutionSettings {
  const cnpj = normalizeCnpj(input.cnpj);
  if (!isValidCnpj(cnpj)) throw new Error("Informe um CNPJ brasileiro válido.");
  const cep = input.cep ? normalizeCep(input.cep) : null;
  if (cep && !isValidCep(cep)) throw new Error("Informe um CEP brasileiro com 8 dígitos.");
  const phone = input.phone ? normalizePhone(input.phone) : null;
  if (phone && !isValidBrazilianPhone(phone)) throw new Error("Informe um telefone brasileiro válido com DDD.");
  const cpf = input.cpf ? normalizeCpf(input.cpf) : null;
  if (cpf && cpf.length !== 11) throw new Error("O CPF deve possuir 11 dígitos.");
  const state = input.state?.trim().toUpperCase() || null;
  if (state && !/^[A-Z]{2}$/.test(state)) throw new Error("Informe uma UF brasileira válida.");
  if (!input.legalName.trim()) throw new Error("Informe a razão social.");
  return {
    legalName: input.legalName.trim(), tradeName: clean(input.tradeName), cnpj,
    cpf, cep, street: clean(input.street), number: clean(input.number), complement: clean(input.complement),
    neighborhood: clean(input.neighborhood), city: clean(input.city), state, phone,
    email: clean(input.email)?.toLowerCase() ?? null, website: clean(input.website), instagram: clean(input.instagram),
  };
}

export async function getInstitution() {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível.");
  const rows = await db.select().from(institutionSettings).orderBy(desc(institutionSettings.id)).limit(1);
  return rows[0] ?? null;
}

export async function saveInstitution(input: InstitutionInput, actorId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível.");
  const values = validateInstitution(input);
  const existing = await getInstitution();
  if (existing) {
    await db.update(institutionSettings).set({ ...values, updatedBy: actorId }).where(eq(institutionSettings.id, existing.id));
    await db.insert(accessAuditLog).values({ userId: actorId, action: "institution.updated", success: 1, details: JSON.stringify({ id: existing.id, cnpj: formatCnpj(values.cnpj) }) });
    return { ...existing, ...values, updatedBy: actorId };
  }
  const [created] = await db.insert(institutionSettings).values({ ...values, createdBy: actorId, updatedBy: actorId });
  await db.insert(accessAuditLog).values({ userId: actorId, action: "institution.created", success: 1, details: JSON.stringify({ cnpj: formatCnpj(values.cnpj) }) });
  return { id: created.insertId, ...values, createdBy: actorId, updatedBy: actorId };
}

export async function deleteInstitution(actorId: number) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível.");
  const existing = await getInstitution();
  if (!existing) return { deleted: false };
  await db.delete(institutionSettings).where(eq(institutionSettings.id, existing.id));
  await db.insert(accessAuditLog).values({ userId: actorId, action: "institution.deleted", success: 1, details: JSON.stringify({ id: existing.id, cnpj: formatCnpj(existing.cnpj) }) });
  return { deleted: true };
}

export async function lookupCep(value: string) {
  const cep = normalizeCep(value);
  if (!isValidCep(cep)) throw new Error("CEP inválido.");
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("O ViaCEP está indisponível no momento.");
  const data = await response.json() as { erro?: boolean; cep?: string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
  if (data.erro) throw new Error("CEP não encontrado.");
  return { cep: data.cep ?? formatCep(cep), street: data.logradouro ?? "", neighborhood: data.bairro ?? "", city: data.localidade ?? "", state: data.uf ?? "" };
}

export async function lookupCnpj(value: string) {
  const cnpj = normalizeCnpj(value);
  if (!isValidCnpj(cnpj)) throw new Error("CNPJ inválido.");
  const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("A consulta pública do CNPJ está indisponível ou não encontrou o registro.");
  const data = await response.json() as { razao_social?: string; nome_fantasia?: string; cep?: string; logradouro?: string; numero?: string; complemento?: string; bairro?: string; municipio?: string; uf?: string; email?: string; ddd_telefone_1?: string };
  return { legalName: data.razao_social ?? "", tradeName: data.nome_fantasia ?? "", cep: data.cep ? formatCep(data.cep) : "", street: data.logradouro ?? "", number: data.numero ?? "", complement: data.complemento ?? "", neighborhood: data.bairro ?? "", city: data.municipio ?? "", state: data.uf ?? "", email: data.email ?? "", phone: data.ddd_telefone_1 ? formatPhone(data.ddd_telefone_1) : "" };
}
