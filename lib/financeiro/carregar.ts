import { listarComprasPorObra } from "@/lib/compras/dados";
import type { Obra } from "@/lib/obras/dados";
import { listarParcelasPorObra } from "./dados";
import type { ObraFinanceira } from "./visao";

// Junta, para várias obras, as parcelas e o valor das compras (cliente e
// /financeiro). Duas consultas em lote, em paralelo, sem uma por obra (N+1).
export async function carregarObrasFinanceiras(obras: Obra[], rota: string): Promise<ObraFinanceira[]> {
  const [compras, parcelas] = await Promise.all([
    listarComprasPorObra(obras),
    listarParcelasPorObra(
      obras.map((obra) => obra.id),
      rota,
    ),
  ]);
  return obras.map((obra) => ({
    id: obra.id,
    nomeCliente: obra.nomeCliente,
    endereco: obra.endereco,
    valorFechado: obra.valorFechado,
    parcelas: parcelas.get(obra.id) ?? [],
    compras: (compras.get(obra.id) ?? []).map((compra) => ({ valor: compra.valor })),
  }));
}
