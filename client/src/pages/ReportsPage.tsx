import DashboardLayout from "@/components/DashboardLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { trpc } from "@/lib/trpc";
import { BarChart3, ChevronLeft, ChevronRight, FileWarning } from "lucide-react";
import { useState } from "react";

export default function ReportsPage() {
  const [page, setPage] = useState(1);
  const query = trpc.reports.imports.useQuery({ page, pageSize: 20 });
  const data = query.data;
  return <DashboardLayout><div className="mx-auto max-w-6xl space-y-6">
    <header><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#185547]">Relatórios / MarketUP</p><h1 className="mt-2 font-serif text-3xl font-semibold text-[#17342d] sm:text-4xl">Divergências de importação</h1><p className="mt-2 text-sm text-slate-600">Histórico persistente das importações, com totais e linhas que precisam de revisão.</p></header>
    <Card className="border-[#dbe8df]"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><BarChart3 className="size-5 text-[#185547]" />Relatórios arquivados</CardTitle></CardHeader><CardContent className="p-0">{query.isLoading ? <div className="p-8 text-sm text-slate-500">Carregando relatórios...</div> : query.error ? <div className="p-8 text-sm text-red-700">{query.error.message}</div> : data?.items.length ? <><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Origem</TableHead><TableHead>Responsável</TableHead><TableHead>Criados</TableHead><TableHead>Atualizados</TableHead><TableHead>Ignorados</TableHead><TableHead>Erros</TableHead><TableHead>Detalhes</TableHead></TableRow></TableHeader><TableBody>{data.items.map(item => <TableRow key={item.id}><TableCell className="whitespace-nowrap">{new Date(item.createdAt).toLocaleString("pt-BR")}</TableCell><TableCell>{item.sourceName || "Não informado"}</TableCell><TableCell>{item.actorName || item.actorEmail || `Usuário ${item.actorId}`}</TableCell><TableCell><Badge variant="secondary">{item.createdCount}</Badge></TableCell><TableCell>{item.updatedCount}</TableCell><TableCell>{item.ignoredCount}</TableCell><TableCell>{item.errorCount ? <Badge variant="destructive">{item.errorCount}</Badge> : <span className="text-slate-500">0</span>}</TableCell><TableCell>{item.errorCount ? <details><summary className="flex cursor-pointer items-center gap-1 text-xs text-[#185547]"><FileWarning className="size-3" />Ver linhas</summary><pre className="mt-2 max-w-[360px] whitespace-pre-wrap text-xs text-slate-600">{item.details}</pre></details> : <span className="text-xs text-slate-400">Sem divergências</span>}</TableCell></TableRow>)}</TableBody></Table><Pager page={data.page} totalPages={data.totalPages} setPage={setPage} /></> : <div className="p-12 text-center text-sm text-slate-500">Nenhuma importação persistida até o momento.</div>}</CardContent></Card>
  </div></DashboardLayout>;
}
function Pager({ page, totalPages, setPage }: { page: number; totalPages: number; setPage: (value: number) => void }) { return <div className="flex items-center justify-between border-t border-[#eef2ed] px-4 py-4"><span className="text-xs text-slate-500">Página {page} de {totalPages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" />Anterior</Button><Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Próxima<ChevronRight className="size-4" /></Button></div></div>; }
