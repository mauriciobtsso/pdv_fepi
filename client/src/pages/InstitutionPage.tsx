import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { Building2, LoaderCircle, MapPin, RefreshCw, Save, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const initial = { legalName: "Federação Espírita Piauiense", tradeName: "Livraria Ramiro Gama", cnpj: "09.590.068/0001-42", cpf: "", cep: "64001-280", street: "R. Olavo Bilac", number: "1394", complement: "", neighborhood: "Centro (Sul)", city: "Teresina", state: "PI", phone: "(86) 3221-2500", email: "fepi@fepiaui.org.br", website: "www.fepiaui.org.br", instagram: "@fepiaui" };
type Values = typeof initial;

function onlyDigits(value: string) { return value.replace(/\D/g, ""); }
function maskCnpj(value: string) { const v = onlyDigits(value).slice(0, 14); return v.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, "$1.$2.$3/$4").replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, "$1.$2.$3/$4-$5"); }
function maskCep(value: string) { const v = onlyDigits(value).slice(0, 8); return v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v; }
function maskPhone(value: string) { const v = onlyDigits(value).slice(0, 11); if (v.length > 10) return v.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3"); return v.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3"); }

export default function InstitutionPage() {
  const query = trpc.institution.get.useQuery();
  const [values, setValues] = useState<Values>(initial);
  const [message, setMessage] = useState<string | null>(null);
  const save = trpc.institution.save.useMutation({ onSuccess: () => { toast.success("Dados institucionais salvos."); query.refetch(); }, onError: e => setMessage(e.message) });
  const remove = trpc.institution.delete.useMutation({ onSuccess: () => { setValues(initial); toast.success("Cadastro institucional excluído."); query.refetch(); }, onError: e => setMessage(e.message) });
  const cepLookup = trpc.institution.lookupCep.useQuery({ cep: values.cep }, { enabled: false });
  const cnpjLookup = trpc.institution.lookupCnpj.useQuery({ cnpj: values.cnpj }, { enabled: false });

  useEffect(() => { if (query.data) setValues({ legalName: query.data.legalName ?? "", tradeName: query.data.tradeName ?? "", cnpj: maskCnpj(query.data.cnpj), cpf: query.data.cpf ?? "", cep: maskCep(query.data.cep ?? ""), street: query.data.street ?? "", number: query.data.number ?? "", complement: query.data.complement ?? "", neighborhood: query.data.neighborhood ?? "", city: query.data.city ?? "", state: query.data.state ?? "", phone: maskPhone(query.data.phone ?? ""), email: query.data.email ?? "", website: query.data.website ?? "", instagram: query.data.instagram ?? "" }); }, [query.data]);
  const update = (key: keyof Values, value: string) => setValues(current => ({ ...current, [key]: value }));
  const lookupCep = async () => { try { const result = await cepLookup.refetch(); if (result.data) setValues(v => ({ ...v, ...result.data, cep: maskCep(result.data.cep) })); } catch { setMessage("Não foi possível consultar o CEP; preencha o endereço manualmente."); } };
  const lookupCnpj = async () => { try { const result = await cnpjLookup.refetch(); if (result.data) setValues(v => ({ ...v, ...result.data, cnpj: v.cnpj })); } catch { setMessage("Não foi possível consultar o CNPJ; a validação local continua disponível."); } };
  const submit = (event: React.FormEvent) => { event.preventDefault(); setMessage(null); save.mutate(values); };

  return <DashboardLayout><div className="mx-auto max-w-[1100px] space-y-6"><header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Configurações institucionais</p><h1 className="mt-2 text-3xl font-semibold text-foreground">Dados da FEPI</h1><p className="mt-2 text-sm text-muted-foreground">Cadastro único, auditado e editável. As consultas externas são auxiliares: salvar não depende de API.</p></header>
    <form onSubmit={submit} className="space-y-6" aria-busy={query.isFetching || save.isPending}>
      <Card className="border-border bg-card shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><Building2 className="size-5 text-primary" />Identificação</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><Field label="Razão social *"><Input value={values.legalName} onChange={e => update("legalName", e.target.value)} required /></Field><Field label="Nome de uso"><Input value={values.tradeName} onChange={e => update("tradeName", e.target.value)} /></Field><Field label="CNPJ *"><div className="flex gap-2"><Input value={values.cnpj} onChange={e => update("cnpj", maskCnpj(e.target.value))} required /><Button type="button" className="min-h-11 min-w-11" variant="outline" aria-label="Consultar CNPJ" title="Consultar CNPJ" onClick={lookupCnpj} disabled={cnpjLookup.isFetching}><Search className="size-4" /></Button></div></Field><Field label="CPF (opcional)"><Input value={values.cpf} onChange={e => update("cpf", e.target.value)} placeholder="000.000.000-00" /></Field></CardContent></Card>
      <Card className="border-border bg-card shadow-sm"><CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="size-5 text-primary" />Endereço</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><Field label="CEP"><div className="flex gap-2"><Input value={values.cep} onChange={e => update("cep", maskCep(e.target.value))} onBlur={() => onlyDigits(values.cep).length === 8 && lookupCep()} placeholder="00000-000" /><Button type="button" className="min-h-11 min-w-11" variant="outline" aria-label="Consultar CEP" title="Consultar CEP" onClick={lookupCep} disabled={cepLookup.isFetching}><Search className="size-4" /></Button></div></Field><Field label="Logradouro"><Input value={values.street} onChange={e => update("street", e.target.value)} /></Field><Field label="Número"><Input value={values.number} onChange={e => update("number", e.target.value)} /></Field><Field label="Complemento"><Input value={values.complement} onChange={e => update("complement", e.target.value)} /></Field><Field label="Bairro"><Input value={values.neighborhood} onChange={e => update("neighborhood", e.target.value)} /></Field><Field label="Cidade"><Input value={values.city} onChange={e => update("city", e.target.value)} /></Field><Field label="UF"><Input maxLength={2} value={values.state} onChange={e => update("state", e.target.value.toUpperCase())} /></Field></CardContent></Card>
      <Card className="border-border bg-card shadow-sm"><CardHeader><CardTitle>Contato e presença digital</CardTitle></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><Field label="Telefone"><Input value={values.phone} onChange={e => update("phone", maskPhone(e.target.value))} placeholder="(00) 00000-0000" /></Field><Field label="E-mail"><Input type="email" value={values.email} onChange={e => update("email", e.target.value)} /></Field><Field label="Site"><Input value={values.website} onChange={e => update("website", e.target.value)} /></Field><Field label="Instagram"><Input value={values.instagram} onChange={e => update("instagram", e.target.value)} /></Field></CardContent></Card>
      {message ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{message}</p> : null}
      <div className="flex flex-wrap justify-between gap-3"><Button type="submit" className="min-h-11" disabled={save.isPending}><Save className="size-4" />{save.isPending ? "Salvando..." : "Salvar cadastro"}</Button><div className="flex gap-2"><Button type="button" className="min-h-11" variant="outline" onClick={() => { setValues(initial); setMessage(null); }}><RefreshCw className="size-4" />Restaurar teste</Button><Button type="button" className="min-h-11" variant="destructive" disabled={!query.data || remove.isPending} onClick={() => window.confirm("Excluir os dados institucionais?") && remove.mutate()}><Trash2 className="size-4" />Excluir cadastro</Button></div></div>
      <p className="text-xs leading-5 text-muted-foreground">CEP: preenchimento opcional via ViaCEP. CNPJ: consulta opcional via BrasilAPI. CPF e telefone são validados localmente por formato brasileiro; nenhuma API paga ou dependência externa é necessária para salvar.</p>
    </form></div></DashboardLayout>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="space-y-1.5"><span className="text-xs font-medium text-slate-600">{label}</span>{children}</label>; }
