import XLSX from "xlsx";
import { eq } from "drizzle-orm";
import { users } from "../drizzle/schema";
import { getDb } from "../server/db";
import { importProducts } from "../server/productImport";

const path = process.argv[2] || "/home/ubuntu/upload/Produtos.xlsx";
const workbook = XLSX.readFile(path, { cellDates: false });
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }).map(row => ({
  barcode: row["Código de Barras"], title: row["Descrição"], acquisitionCost: row["Preço de Custo"], salePrice: row["Preço Venda Varejo"], stockTotal: row["Quantidade em Estoque"], publisher: row["Marca"], category: row["Categoria do Produto"], origin: "MarketUP", sku: row["Código Interno"], availability: String(row["Ativo"]).toLowerCase() === "não" ? "inactive" : "available",
}));

const db = await getDb();
if (!db) throw new Error("DATABASE_URL não está disponível.");
const actors = await db.select({ id: users.id }).from(users).where(eq(users.status, "active")).limit(1);
if (!actors[0]) throw new Error("Nenhum usuário ativo encontrado para registrar a auditoria.");
const report = await importProducts(rows, actors[0].id);
console.log(JSON.stringify({ file: path, rows: rows.length, ...report }, null, 2));
process.exit(0);
