import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

export type ProductFormValues = {
  title: string;
  author: string;
  publisher: string;
  category: string;
  thematicArea: string;
  bookProfile: string;
  isbn: string;
  ean: string;
  sku: string;
  barcode: string;
  acquisitionCost: string;
  salePrice: string;
  stockTotal: string;
  stockReserved: string;
  stockConsigned: string;
  origin: string;
  location: string;
  availability: "available" | "inactive";
};

type ProductRecord = ProductFormValues & { id: number };

type ProductFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProduct?: ProductRecord | null;
  onSubmit: (values: ProductFormValues) => void;
  isPending: boolean;
};

const emptyValues: ProductFormValues = {
  title: "",
  author: "",
  publisher: "",
  category: "",
  thematicArea: "",
  bookProfile: "",
  isbn: "",
  ean: "",
  sku: "",
  barcode: "",
  acquisitionCost: "0",
  salePrice: "0",
  stockTotal: "0",
  stockReserved: "0",
  stockConsigned: "0",
  origin: "",
  location: "",
  availability: "available",
};

function fromProduct(product?: ProductRecord | null): ProductFormValues {
  if (!product) return emptyValues;
  return {
    title: product.title,
    author: product.author ?? "",
    publisher: product.publisher ?? "",
    category: product.category ?? "",
    thematicArea: product.thematicArea ?? "",
    bookProfile: product.bookProfile ?? "",
    isbn: product.isbn ?? "",
    ean: product.ean ?? "",
    sku: product.sku ?? "",
    barcode: product.barcode ?? "",
    acquisitionCost: String(product.acquisitionCost ?? 0),
    salePrice: String(product.salePrice ?? 0),
    stockTotal: String(product.stockTotal ?? 0),
    stockReserved: String(product.stockReserved ?? 0),
    stockConsigned: String(product.stockConsigned ?? 0),
    origin: product.origin ?? "",
    location: product.location ?? "",
    availability: product.availability,
  };
}

export function ProductFormDialog({
  open,
  onOpenChange,
  initialProduct,
  onSubmit,
  isPending,
}: ProductFormDialogProps) {
  const [values, setValues] = useState<ProductFormValues>(() => fromProduct(initialProduct));
  const [error, setError] = useState<string | null>(null);
  const isEditing = Boolean(initialProduct);

  useEffect(() => {
    if (open) {
      setValues(fromProduct(initialProduct));
      setError(null);
    }
  }, [initialProduct, open]);

  const update = (key: keyof ProductFormValues, value: string) => {
    setValues(current => ({ ...current, [key]: value }));
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const total = Number(values.stockTotal);
    const reserved = Number(values.stockReserved);
    const consigned = Number(values.stockConsigned);
    if (!values.title.trim()) {
      setError("Informe o título do produto.");
      return;
    }
    if (!Number.isFinite(total) || !Number.isFinite(reserved) || !Number.isFinite(consigned) || reserved + consigned > total) {
      setError("Reservado e consignado não podem superar o estoque total.");
      return;
    }
    setError(null);
    onSubmit(values);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar produto" : "Cadastrar produto"}</DialogTitle>
          <DialogDescription>
            Mantenha os identificadores e o estoque claros. O sistema registra a alteração na auditoria.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-6" aria-busy={isPending}>
          <section className="space-y-3">
            <div className="border-b border-border pb-2"><h2 className="text-sm font-semibold text-primary">Identificação</h2><p className="mt-1 text-xs text-muted-foreground">Informações principais para localizar o item.</p></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Título *" className="sm:col-span-2">
                <Input value={values.title} onChange={event => update("title", event.target.value)} placeholder="Ex.: O Evangelho Segundo o Espiritismo" required />
              </Field>
              <Field label="Autor"><Input value={values.author} onChange={event => update("author", event.target.value)} /></Field>
              <Field label="Editora"><Input value={values.publisher} onChange={event => update("publisher", event.target.value)} /></Field>
              <Field label="Categoria"><Input value={values.category} onChange={event => update("category", event.target.value)} placeholder="Livro, sebo, produto..." /></Field>
              <Field label="Área temática"><Input value={values.thematicArea} onChange={event => update("thematicArea", event.target.value)} /></Field>
              <Field label="Perfil do livro"><Input value={values.bookProfile} onChange={event => update("bookProfile", event.target.value)} /></Field>
              <Field label="Origem"><Input value={values.origin} onChange={event => update("origin", event.target.value)} placeholder="NF-e, doação, distribuidora..." /></Field>
            </div>
          </section>

          <section className="space-y-3">
            <div className="border-b border-border pb-2"><h2 className="text-sm font-semibold text-primary">Códigos</h2><p className="mt-1 text-xs text-muted-foreground">Use os identificadores disponíveis no acervo.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="ISBN"><Input value={values.isbn} onChange={event => update("isbn", event.target.value)} /></Field>
              <Field label="EAN"><Input value={values.ean} onChange={event => update("ean", event.target.value)} /></Field>
              <Field label="SKU"><Input value={values.sku} onChange={event => update("sku", event.target.value)} /></Field>
              <Field label="Código de barras"><Input value={values.barcode} onChange={event => update("barcode", event.target.value)} /></Field>
            </div>
          </section>

          <section className="space-y-3">
            <div className="border-b border-border pb-2"><h2 className="text-sm font-semibold text-primary">Preço e estoque</h2><p className="mt-1 text-xs text-muted-foreground">Valores e quantidades são registrados na auditoria.</p></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Custo de aquisição"><Input type="number" min="0" step="0.001" value={values.acquisitionCost} onChange={event => update("acquisitionCost", event.target.value)} /></Field>
              <Field label="Preço de venda *"><Input type="number" min="0" step="0.01" value={values.salePrice} onChange={event => update("salePrice", event.target.value)} required /></Field>
              <Field label="Estoque total"><Input type="number" min="0" step="1" value={values.stockTotal} onChange={event => update("stockTotal", event.target.value)} /></Field>
              <Field label="Reservado"><Input type="number" min="0" step="1" value={values.stockReserved} onChange={event => update("stockReserved", event.target.value)} /></Field>
              <Field label="Consignado"><Input type="number" min="0" step="1" value={values.stockConsigned} onChange={event => update("stockConsigned", event.target.value)} /></Field>
              <Field label="Localização"><Input value={values.location} onChange={event => update("location", event.target.value)} placeholder="Estante A / Caixa 01" /></Field>
              <Field label="Situação">
                <Select value={values.availability} onValueChange={value => update("availability", value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="available">Disponível</SelectItem>
                    <SelectItem value="inactive">Inativo</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </section>

          {error ? <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800"><AlertCircle className="mt-0.5 size-4 shrink-0" /><span>{error}</span></p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" className="min-h-11" disabled={isPending}>{isPending ? <><LoaderCircle className="size-4 animate-spin" /> Salvando...</> : isEditing ? "Salvar alterações" : "Cadastrar produto"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return <label className={`space-y-1.5 ${className ?? ""}`}><span className="text-xs font-medium text-slate-600">{label}</span>{children}</label>;
}
