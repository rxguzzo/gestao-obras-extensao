import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ordenarParcelas, type Parcela } from "./parcelas";

// Leitura das parcelas (Etapa 5): de uma obra (a ficha) ou de várias de uma
// vez (Início, cliente, /financeiro e exportação), sem uma consulta por obra.

type LinhaParcela = {
  id: string;
  obra_id: string;
  valor: string; // numeric lido como texto (valor::text): sem float
  vencimento: string;
  recebida_em: string | null;
};

const COLUNAS = "id, obra_id, valor::text, vencimento, recebida_em";
// Como nas compras: os ids vão na URL do .in(), então em lotes de 100.
const IDS_POR_LOTE = 100;

function converterLinha(linha: LinhaParcela): Parcela {
  return { id: linha.id, valor: linha.valor, vencimento: linha.vencimento, recebidaEm: linha.recebida_em };
}

export async function listarParcelasDaObra(obraId: string): Promise<Parcela[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("parcelas")
    .select(COLUNAS)
    .eq("obra_id", obraId)
    .overrideTypes<LinhaParcela[], { merge: false }>();

  if (error) {
    log.error("falha ao listar parcelas", { requestId: await obterRequestId(), rota: "/obras/[id]", obraId, codigo: error.code });
    throw new Error("Não foi possível carregar as parcelas.");
  }
  return ordenarParcelas(data.map(converterLinha));
}

// Parcelas de VÁRIAS obras: Map id da obra → parcelas dela (sem parcelas =
// lista vazia). Lotes de 100 ids, cada lote em páginas de 1.000 linhas.
export async function listarParcelasPorObra(obraIds: string[], rota: string): Promise<Map<string, Parcela[]>> {
  const porObra = new Map<string, Parcela[]>(obraIds.map((id) => [id, []]));
  if (obraIds.length === 0) return porObra;

  const supabase = await criarClienteServidor();
  const lotes: string[][] = [];
  for (let i = 0; i < obraIds.length; i += IDS_POR_LOTE) lotes.push(obraIds.slice(i, i + IDS_POR_LOTE));
  const respostas = await Promise.all(
    lotes.map((lote) =>
      buscarTodasAsLinhas((de, ate) =>
        supabase
          .from("parcelas")
          .select(COLUNAS)
          .in("obra_id", lote)
          .order("id", { ascending: true })
          .range(de, ate)
          .overrideTypes<LinhaParcela[], { merge: false }>(),
      ),
    ),
  );
  const error = respostas.find((resposta) => resposta.error)?.error ?? null;
  if (error) {
    log.error("falha ao listar parcelas das obras", { requestId: await obterRequestId(), rota, codigo: error.code });
    throw new Error("Não foi possível carregar as parcelas.");
  }

  for (const linha of respostas.flatMap((resposta) => resposta.data ?? [])) {
    porObra.get(linha.obra_id)?.push(converterLinha(linha));
  }
  for (const [id, parcelas] of porObra) porObra.set(id, ordenarParcelas(parcelas));
  return porObra;
}
