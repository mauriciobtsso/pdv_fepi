import { ProductFormDialog, type ProductFormValues } from "@/components/ProductFormDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import type { inferRouterOutputs } from "@trpc/server";
import { BookOpen, ChevronLeft, ChevronRight, Edit3, FileUp, Filter, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import type { AppRouter } from "../../../server/routers";
import * as XLSX from "xlsx";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

type CatalogListOutput = inferRouterOutputs<AppRouter>["catalog"]["list"];
type ProductItem = CatalogListOutput["items"][number];
type DraftFilters = { search: string; category: string; availability: "all" | "available" | "inactive"; consignedOnly: boolean };

const defaultDraft: DraftFilters = { search: "", category: "all", availability: "all", consignedOnly: false };

export default function CatalogPage() {
  const [, setLocation] = useLocation();
  const { data: user } = trpc.auth.me.useQuery();
  const [draft, setDraft] = useState(defaultDraft);
  const [filters, setFilters] = useState(defaultDraft);
  const [page, setPage] = useState(1);
  const [hasSearched, setHasSearched] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);

  const listQuery = trpc.catalog.list.useQuery(
    { page, pageSize: 12, search: filters.search || undefined, category: filters.category, availability: filters.availability, consignedOnly: filters.consignedOnly },
    { enabled: hasSearched },
  );
  const categoriesQuery = trpc.catalog.list.useQuery({ page: 1, pageSize: 50 }, { enabled: hasSearched });
  const utils = trpc.useUtils();
  const createMutation = trpc.catalog.create.useMutation({
    onSuccess: product => {
      toast.success("Produto cadastrado.");
      setDialogOpen(false);
      setEditingProduct(null);
      setDraft(current => ({ ...current, search: product.title }));
      setFilters(current => ({ ...current, search: product.title }));
      setPage(1);
      setHasSearched(true);
      void utils.catalog.stats.invalidate();
      void utils.catalog.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const updateMutation = trpc.catalog.update.useMutation({
    onSuccess: () => {
      toast.success("Produto atualizado.");
      setDialogOpen(false);
      setEditingProduct(null);
      void utils.catalog.stats.invalidate();
      void utils.catalog.list.invalidate();
    },
    onError: error => toast.error(error.message),
  });
  const importMutation = trpc.catalog.import.useMutation({
    onSuccess: result => {
      toast.success(`Importação concluída: ${result.created} criados, ${result.updated} atualizados, ${result.ignored} ignorados.`);
      if (result.errors.length) toast.warning(`${result.errors.length} linha(s) precisam de revisão.`);
      void utils.catalog.stats.invalidate();
      void utils.catalog.list.invalidate();
      setHasSearched(true);
    },
    onError: error => toast.error(error.message),
  });

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters(draft);
    setPage(1);
    setHasSearched(true);
  };

  const openCreate = () => {
    setEditingProduct(null);
    setDialogOpen(true);
  };

  const openEdit = (product: ProductItem) => {
    setEditingProduct(product);
    setDialogOpen(true);
  };

  const submitProduct = (values: ProductFormValues) => {
    const payload = {
      ...values,
      author: values.author || null,
      publisher: values.publisher || null,
      category: values.category || null,
      thematicArea: values.thematicArea || null,
      bookProfile: values.bookProfile || null,
      isbn: values.isbn || null,
      ean: values.ean || null,
      sku: values.sku || null,
      barcode: values.barcode || null,
      origin: values.origin || null,
      location: values.location || null,
      acquisitionCost: Number(values.acquisitionCost || 0),
      salePrice: Number(values.salePrice || 0),
      stockTotal: Number(values.stockTotal || 0),
      stockReserved: Number(values.stockReserved || 0),
      stockConsigned: Number(values.stockConsigned || 0),
    };
    if (editingProduct) updateMutation.mutate({ ...payload, id: editingProduct.id });
    else createMutation.mutate(payload);
  };

  const importMarketup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[workbook.SheetNames[0]], { defval: "" }).map(row => ({
        barcode: row["Código de Barras"], title: row["Descrição"], acquisitionCost: row["Preço de Custo"], salePrice: row["Preço Venda Varejo"], stockTotal: row["Quantidade em Estoque"], publisher: row["Marca"], category: row["Categoria do Produto"], origin: "MarketUP", sku: row["Código Interno"], availability: String(row["Ativo"]).toLowerCase() === "não" ? "inactive" : "available",
      }));
      if (!rows.length) throw new Error("A planilha não possui linhas de produtos.");
      importMutation.mutate({ rows, sourceName: file.name });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível ler a planilha.");
    }
  };

  const categories = Array.from(new Set((categoriesQuery.data?.items ?? []).map(item => item.category).filter(Boolean) as string[])).sort();
  const data = listQuery.data;
  const totalPages = data?.totalPages ?? 1;
  const isAdmin = user?.role === "admin" || user?.access?.permissions.some(permission => permission.code === "catalog.write") === true;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-[1440px] space-y-6">
        <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <button onClick={() => setLocation("/")} className="mb-3 min-h-11 text-left text-xs font-semibold uppercase tracking-[0.18em] text-primary hover:underline">Visão geral / Catálogo</button>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground [text-wrap:balance] sm:text-4xl">Catálogo e estoque</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Consulte por identificador ou refine a busca. A tela começa vazia para preservar velocidade em catálogos grandes.</p>
          </div>
          {isAdmin ? <div className="flex flex-wrap gap-2"><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent"><FileUp className="size-4" />{importMutation.isPending ? "Importando..." : "Importar MarketUP"}<input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={importMarketup} disabled={importMutation.isPending} /></label><Button className="min-h-11" onClick={openCreate}><Plus className="size-4" />Cadastrar produto</Button></div> : null}
        </header>

        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="border-b border-border pb-4"><CardTitle className="flex items-center gap-2 text-base"><SlidersHorizontal className="size-4 text-primary" />Consulta sob demanda</CardTitle><p className="text-sm text-muted-foreground">Use um termo, filtros ou consulte todo o catálogo.</p></CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={submitSearch} className="grid gap-3 lg:grid-cols-[minmax(260px,1.8fr)_minmax(150px,0.8fr)_minmax(150px,0.8fr)_auto]">
              <label className="relative"><span className="sr-only">Buscar no catálogo</span><Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" /><Input type="search" className="min-h-11 pl-9" value={draft.search} onChange={event => setDraft(current => ({ ...current, search: event.target.value }))} placeholder="Título, autor, ISBN, SKU ou código de barras" /></label>
              <Select value={draft.category} onValueChange={value => setDraft(current => ({ ...current, category: value }))}><SelectTrigger className="min-h-11" aria-label="Filtrar por categoria"><SelectValue placeholder="Categoria" /></SelectTrigger><SelectContent><SelectItem value="all">Todas as categorias</SelectItem>{categories.map(category => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent></Select>
              <Select value={draft.availability} onValueChange={value => setDraft(current => ({ ...current, availability: value as DraftFilters["availability"] }))}><SelectTrigger className="min-h-11" aria-label="Filtrar por disponibilidade"><SelectValue placeholder="Disponibilidade" /></SelectTrigger><SelectContent><SelectItem value="all">Qualquer situação</SelectItem><SelectItem value="available">Disponível</SelectItem><SelectItem value="inactive">Inativo</SelectItem></SelectContent></Select>
              <Button type="submit" className="min-h-11"><Filter className="size-4" />Consultar</Button>
            </form>
            <label className="mt-4 flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={draft.consignedOnly} onChange={event => setDraft(current => ({ ...current, consignedOnly: event.target.checked }))} className="size-4 accent-primary" />Mostrar apenas consignados</label>
          </CardContent>
        </Card>

        {!hasSearched ? (
          <EmptyState onSearch={() => { setHasSearched(true); setFilters(draft); setPage(1); }} />
        ) : listQuery.isLoading ? (
          <LoadingState />
        ) : listQuery.error ? (
          <Card><CardContent className="py-12 text-center"><p className="font-medium text-red-700">Não foi possível consultar o catálogo.</p><p className="mt-1 text-sm text-slate-500">{listQuery.error.message}</p><Button className="mt-4" variant="outline" onClick={() => void listQuery.refetch()}>Tentar novamente</Button></CardContent></Card>
        ) : (
          <Card className="overflow-hidden border-border bg-card shadow-sm">
            <CardHeader className="flex-row items-center justify-between border-b border-border pb-4"><div><CardTitle className="text-base">Resultados</CardTitle><p className="mt-1 text-xs text-muted-foreground" aria-live="polite">{data?.total ?? 0} produto(s) encontrado(s)</p></div><Badge variant="outline">Página {data?.page ?? page} de {totalPages}</Badge></CardHeader>
            <CardContent className="p-0">
              {data?.items.length ? <>
                <div className="overflow-x-auto" role="region" aria-label="Resultados do catálogo" tabIndex={0}><Table><TableHeader><TableRow><TableHead>Produto</TableHead><TableHead>Identificadores</TableHead><TableHead>Preço</TableHead><TableHead>Estoque</TableHead><TableHead>Situação</TableHead>{isAdmin ? <TableHead className="text-right">Ação</TableHead> : null}</TableRow></TableHeader><TableBody>{data.items.map(item => <TableRow key={item.id}><TableCell><div className="min-w-[220px]"><p className="font-medium text-foreground">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.author || "Autor não informado"}{item.publisher ? ` · ${item.publisher}` : ""}</p></div></TableCell><TableCell><div className="space-y-1 text-xs text-muted-foreground"><p>{item.isbn ? `ISBN ${item.isbn}` : item.ean ? `EAN ${item.ean}` : "Sem ISBN/EAN"}</p><p>{item.sku ? `SKU ${item.sku}` : item.barcode ? `Barras ${item.barcode}` : "Sem SKU/código"}</p></div></TableCell><TableCell><p className="font-semibold text-foreground">{money.format(Number(item.salePrice))}</p><p className="text-xs text-muted-foreground">custo {money.format(Number(item.acquisitionCost))}</p></TableCell><TableCell><div className="min-w-[120px] space-y-1"><p className="font-semibold text-foreground">{item.stockAvailable} disponível</p><p className="text-xs text-muted-foreground">total {item.stockTotal} · reservado {item.stockReserved}</p>{item.stockConsigned > 0 ? <Badge variant="secondary" className="bg-[#fff5d9] text-[#896a18]">{item.stockConsigned} consignado</Badge> : null}</div></TableCell><TableCell>{item.availability === "available" ? <Badge className="bg-[#e2f1e6] text-[#1d6a4d]">Ativo</Badge> : <Badge variant="outline">Inativo</Badge>}</TableCell>{isAdmin ? <TableCell className="text-right"><Button variant="ghost" size="sm" className="min-h-10" onClick={() => openEdit(item)}><Edit3 className="size-4" />Editar</Button></TableCell> : null}</TableRow>)}</TableBody></Table></div>
                <div className="flex flex-col gap-3 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs text-muted-foreground">Mostrando {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} de {data.total}</p><div className="flex items-center gap-2"><Button variant="outline" size="sm" className="min-h-10" disabled={page <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}><ChevronLeft className="size-4" />Anterior</Button><Button variant="outline" size="sm" className="min-h-10" disabled={page >= totalPages} onClick={() => setPage(value => Math.min(totalPages, value + 1))}>Próxima<ChevronRight className="size-4" /></Button></div></div>
              </> : <div className="px-6 py-14 text-center"><BookOpen className="mx-auto size-9 text-[#9ab9a8]" /><p className="mt-3 font-medium text-[#17342d]">Nenhum produto encontrado</p><p className="mt-1 text-sm text-slate-500">Ajuste os filtros ou cadastre um novo produto.</p></div>}
            </CardContent>
          </Card>
        )}
      </div>
      {isAdmin ? <ProductFormDialog open={dialogOpen} onOpenChange={setDialogOpen} initialProduct={editingProduct ? { ...editingProduct, acquisitionCost: String(editingProduct.acquisitionCost), salePrice: String(editingProduct.salePrice), stockTotal: String(editingProduct.stockTotal), stockReserved: String(editingProduct.stockReserved), stockConsigned: String(editingProduct.stockConsigned), author: editingProduct.author ?? "", publisher: editingProduct.publisher ?? "", category: editingProduct.category ?? "", thematicArea: editingProduct.thematicArea ?? "", bookProfile: editingProduct.bookProfile ?? "", isbn: editingProduct.isbn ?? "", ean: editingProduct.ean ?? "", sku: editingProduct.sku ?? "", barcode: editingProduct.barcode ?? "", origin: editingProduct.origin ?? "", location: editingProduct.location ?? "" } : null} onSubmit={submitProduct} isPending={createMutation.isPending || updateMutation.isPending} /> : null}
    </DashboardLayout>
  );
}

function EmptyState({ onSearch }: { onSearch: () => void }) {
  return <Card className="border-dashed border-[#b8d1c0] bg-[#f8fbf7]"><CardContent className="flex flex-col items-center justify-center px-6 py-16 text-center"><div className="flex size-14 items-center justify-center rounded-2xl bg-[#e2f1e6] text-[#185547]"><BookOpen className="size-7" /></div><h2 className="mt-5 font-serif text-2xl font-semibold text-[#17342d]">O catálogo está pronto para consulta</h2><p className="mt-2 max-w-md text-sm leading-6 text-slate-600">Digite um termo ou use os filtros acima. A busca sob demanda evita carregar toda a lista sem necessidade.</p><Button className="mt-5" onClick={onSearch}><Search className="size-4" />Consultar sem filtro</Button></CardContent></Card>;
}

function LoadingState() {
  return <Card aria-busy="true" aria-label="Carregando resultados"><CardContent className="space-y-3 py-6">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="h-14 animate-pulse rounded-lg bg-muted" />)}</CardContent></Card>;
}
