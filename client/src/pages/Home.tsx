import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { ArrowRight, BarChart3, BookOpen, Boxes, CircleDollarSign, ShieldCheck, Users } from "lucide-react";
import { useLocation } from "wouter";

const number = new Intl.NumberFormat("pt-BR");

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: user } = trpc.auth.me.useQuery();
  const statsQuery = trpc.catalog.stats.useQuery();
  const stats = statsQuery.data ?? { totalProducts: 0, totalStock: 0, availableStock: 0, consignedStock: 0 };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1440px] space-y-8" aria-busy={statsQuery.isLoading}>
        <header className="relative overflow-hidden rounded-[28px] bg-[#17342d] px-6 py-8 text-white shadow-[0_20px_50px_rgba(23,52,45,0.18)] sm:px-10 sm:py-10">
          <div className="absolute -right-16 -top-20 size-64 rounded-full border-[28px] border-[#d6aa4a]/20" />
          <div className="absolute -bottom-24 right-24 size-48 rounded-full border-[18px] border-[#7fae8c]/20" />
          <div className="relative max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#d6aa4a]">FEPI · Livraria Ramiro Gama</p>
            <h1 className="mt-4 max-w-4xl font-serif text-3xl font-semibold leading-tight [text-wrap:balance] sm:text-5xl">Operação clara para um acervo que circula.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#d6e7df] sm:text-base">A base do ERP está pronta. Começamos pelo catálogo e pelo estoque central, com acesso protegido, busca sob demanda e registro das alterações.</p>
            <div className="mt-7 flex flex-wrap gap-3"><Button className="bg-[#d6aa4a] text-[#17342d] hover:bg-[#e3bd67]" onClick={() => setLocation("/catalogo")}><BookOpen className="size-4" />Abrir catálogo<ArrowRight className="size-4" /></Button><span className="inline-flex items-center gap-2 rounded-md border border-white/15 px-4 text-sm text-[#d6e7df]"><ShieldCheck className="size-4 text-[#9dccaa]" />Sessão protegida</span></div>
          </div>
        </header>

        <section aria-labelledby="resumo-operacional" className="space-y-3">
          <h2 id="resumo-operacional" className="text-sm font-semibold text-foreground">Resumo operacional</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Produtos cadastrados" value={statsQuery.isLoading ? "—" : number.format(stats.totalProducts)} caption="itens no catálogo" icon={BookOpen} tone="green" />
            <MetricCard label="Unidades em estoque" value={statsQuery.isLoading ? "—" : number.format(stats.totalStock)} caption="estoque total" icon={Boxes} tone="gold" />
            <MetricCard label="Disponíveis para venda" value={statsQuery.isLoading ? "—" : number.format(stats.availableStock)} caption="após reservas e consignações" icon={CircleDollarSign} tone="blue" />
            <MetricCard label="Em consignação" value={statsQuery.isLoading ? "—" : number.format(stats.consignedStock)} caption="fora do balcão" icon={Users} tone="violet" />
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
          <Card className="border-[#dbe8df] bg-white/90 shadow-[0_14px_40px_rgba(24,85,71,0.06)]"><CardHeader><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#185547]">Primeiro ciclo</p><CardTitle className="mt-2 text-xl text-[#17342d]">Fundação operacional</CardTitle></div><BarChart3 className="size-5 text-[#9ab9a8]" /></div></CardHeader><CardContent className="space-y-4"><RoadmapItem done title="Base persistente" description="React, API tRPC, Drizzle e banco MySQL gerenciado." /><RoadmapItem done title="Catálogo e estoque" description="Cadastro, busca, filtros, paginação e auditoria." /><RoadmapItem title="Perfis e permissões" description="Convites, perfis, permissões e auditoria de acesso." /><RoadmapItem title="PDV e caixa" description="Terminais, abertura e fechamento de caixa por terminal." /></CardContent></Card>
          <Card className="border-[#dbe8df] bg-[#f8fbf7] shadow-[0_14px_40px_rgba(24,85,71,0.06)]"><CardHeader><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#185547]">Sessão atual</p><CardTitle className="mt-2 text-xl text-[#17342d]">{user?.name || "Operador autenticado"}</CardTitle></CardHeader><CardContent className="space-y-4"><div className="rounded-xl border border-[#dbe8df] bg-white p-4"><p className="text-xs uppercase tracking-[0.14em] text-slate-500">Perfil</p><p className="mt-1 font-medium text-[#17342d]">{user?.role === "admin" ? "Administrador" : "Usuário autenticado"}</p><p className="mt-1 text-sm text-slate-500">{user?.email || "E-mail não informado"}</p></div><p className="text-sm leading-6 text-slate-600">As próximas áreas serão liberadas por permissão. Nenhum dado de venda real é usado nesta etapa.</p><Button variant="outline" className="w-full" onClick={() => setLocation("/catalogo")}>Consultar estoque<ArrowRight className="size-4" /></Button></CardContent></Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

function MetricCard({ label, value, caption, icon: Icon, tone }: { label: string; value: string; caption: string; icon: typeof BookOpen; tone: "green" | "gold" | "blue" | "violet" }) {
  const colors = { green: "bg-[#e2f1e6] text-[#185547]", gold: "bg-[#fff5d9] text-[#896a18]", blue: "bg-[#e6f0f7] text-[#2c6080]", violet: "bg-[#eeeafa] text-[#67558d]" };
  return <Card className="border-[#dbe8df] bg-white/90 shadow-[0_14px_40px_rgba(24,85,71,0.05)]"><CardContent className="p-5"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight text-[#17342d]">{value}</p><p className="mt-1 text-xs text-slate-500">{caption}</p></div><div className={`flex size-10 items-center justify-center rounded-xl ${colors[tone]}`}><Icon className="size-5" /></div></div></CardContent></Card>;
}

function RoadmapItem({ done = false, title, description }: { done?: boolean; title: string; description: string }) {
  return <div className="flex gap-3"><div className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs ${done ? "bg-[#e2f1e6] text-[#185547]" : "border border-[#cbded0] text-slate-400"}`}>{done ? "✓" : "·"}</div><div><p className="text-sm font-medium text-[#17342d]">{title}</p><p className="mt-1 text-sm leading-5 text-slate-500">{description}</p></div></div>;
}
