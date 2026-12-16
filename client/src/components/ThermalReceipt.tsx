import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

export type ReceiptData = NonNullable<inferRouterOutputs<AppRouter>["pos"]["receipt"]>;

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const paymentLabels: Record<ReceiptData["payments"][number]["method"], string> = { cash: "Dinheiro", debit: "Débito", credit: "Crédito", pix: "PIX", other: "Outro" };
const saleStatusLabels: Record<ReceiptData["sale"]["status"], string> = { completed: "Concluída", cancelled: "Cancelada", partially_refunded: "Parcialmente estornada", refunded: "Estornada" };

export default function ThermalReceipt({ data }: { data: ReceiptData }) {
  const institutionName = data.institution?.tradeName || data.institution?.legalName || "FEPI · Livraria Ramiro Gama";
  const saleDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(data.sale.createdAt));
  return <div>
    <div className="thermal-center thermal-strong">{institutionName}</div>
    <div className="thermal-center">CUPOM DE VENDA · NÃO FISCAL</div>
    <div className="thermal-separator" />
    <div className="thermal-row"><span>Comprovante</span><span>{data.sale.receiptNumber}</span></div>
    <div className="thermal-row"><span>Data</span><span>{saleDate}</span></div>
    {data.operator?.name ? <div className="thermal-row"><span>Operador</span><span>{data.operator.name}</span></div> : null}
    {data.terminal ? <div className="thermal-row"><span>Terminal</span><span>{data.terminal.code}</span></div> : null}
    {data.sale.customerName ? <div className="thermal-row"><span>Cliente</span><span>{data.sale.customerName}</span></div> : null}
    <div className="thermal-separator" />
    {data.items.map(item => <div className="thermal-item" key={item.id}><div className="thermal-strong">{item.titleSnapshot}</div><div className="thermal-row"><span>{item.quantity} × {money.format(Number(item.unitPrice))}</span><span>{money.format(Number(item.lineTotal))}</span></div></div>)}
    <div className="thermal-separator" />
    <div className="thermal-row"><span>Subtotal</span><span>{money.format(Number(data.sale.subtotal))}</span></div>
    {Number(data.sale.discount) > 0 ? <div className="thermal-row"><span>Desconto</span><span>- {money.format(Number(data.sale.discount))}</span></div> : null}
    <div className="thermal-row thermal-total"><span>Total</span><span>{money.format(Number(data.sale.total))}</span></div>
    <div className="thermal-separator" />
    <div className="thermal-strong">Pagamentos</div>
    {data.payments.map(payment => <div className="thermal-row" key={payment.id}><span>{paymentLabels[payment.method]}{payment.installments > 1 ? ` · ${payment.installments}x` : ""}</span><span>{money.format(Number(payment.amount))}</span></div>)}
    {data.sale.status !== "completed" ? <div className="thermal-center thermal-strong">Status: {saleStatusLabels[data.sale.status]}</div> : null}
    <div className="thermal-separator" />
    <div className="thermal-center">Obrigado pela preferência.</div>
    <div className="thermal-center">Guarde este comprovante.</div>
  </div>;
}

export { paymentLabels, saleStatusLabels };
