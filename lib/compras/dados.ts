import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { calcularDataIniciar, chegariaDepoisDoInicio, ordenarCompras } from "./datas";

// Leitura das compras, já com a data de iniciar calculada: de uma obra (a
// edição) ou de várias de uma vez (a lista /obras, Tarefa 5a).

export type CompraNaObra = {
  id: string;
  materialId: string;
  nomeMaterial: string;
  prazoDias: number;
  ajustada: string | null; // "aaaa-mm-dd" ou null
  pedido: string | null; // "aaaa-mm-dd" ou null
  chegada: string | null; // "aaaa-mm-dd" ou null
  // Etapa 5: valor da compra (decimal do banco, "14200.00"), opcional.
  valor: string | null;
  dataIniciar: string | null; // a data EFETIVA (ajustada ou calculada)
  origem: "ajustada" | "calculada" | null; // null = sem data (falta o início da produção)
  // Aviso (não bloqueia): a chegada prevista (pedido + prazo ou, sem pedido,
  // ajustada + prazo) passa do início da produção; nunca se já chegou.
  chegariaTarde: boolean;
};

// Formato bruto do banco. "material:materiais(...)" traz o nome e o prazo
// do material junto, pela chave estrangeira material_id.
type LinhaCompra = {
  id: string;
  obra_id: string;
  material_id: string;
  data_iniciar_ajustada: string | null;
  data_pedido: string | null;
  data_chegada_real: string | null;
  valor: string | null; // numeric lido como texto (valor::text): sem float
  material: { nome: string; prazo_dias: number } | null;
};

// Quantos ids de obra vão em cada consulta de compras (ver listarComprasPorObra).
const IDS_POR_LOTE = 100;

// Mesmo select nas duas consultas: o prazo do material vem junto, pela chave
// estrangeira (sem uma consulta a mais por material).
const COLUNAS =
  "id, obra_id, material_id, data_iniciar_ajustada, data_pedido, data_chegada_real, valor::text, material:materiais(nome, prazo_dias)";

// Linha do banco → compra da tela. O início da produção (planejado) vem da
// obra: a data de iniciar é calculada na leitura, nunca guardada.
function converterLinha(linha: LinhaCompra, inicioProducao: string | null): CompraNaObra {
  const prazoDias = linha.material?.prazo_dias ?? 0;
  const dataIniciar = calcularDataIniciar(inicioProducao, prazoDias, linha.data_iniciar_ajustada);
  return {
    id: linha.id,
    materialId: linha.material_id,
    nomeMaterial: linha.material?.nome ?? "",
    prazoDias,
    ajustada: linha.data_iniciar_ajustada,
    pedido: linha.data_pedido,
    chegada: linha.data_chegada_real,
    valor: linha.valor,
    dataIniciar,
    origem: linha.data_iniciar_ajustada ? "ajustada" : dataIniciar ? "calculada" : null,
    chegariaTarde: chegariaDepoisDoInicio({
      ajustada: linha.data_iniciar_ajustada,
      pedido: linha.data_pedido,
      chegada: linha.data_chegada_real,
      prazoDias,
      inicio: inicioProducao,
    }),
  };
}

export async function listarComprasDaObra(obraId: string, inicioProducao: string | null): Promise<CompraNaObra[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("compras")
    .select(COLUNAS)
    .eq("obra_id", obraId)
    .overrideTypes<LinhaCompra[], { merge: false }>();

  if (error) {
    log.error("falha ao listar compras", {
      requestId: await obterRequestId(),
      rota: "/obras/[id]",
      obraId,
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar as compras.");
  }

  return ordenarCompras(data.map((linha) => converterLinha(linha, inicioProducao)));
}

// Compras de VÁRIAS obras numa consulta só (lista /obras). Uma consulta por
// obra seria o problema "N+1": 30 obras = 31 idas ao banco. Aqui é uma
// ida só, filtrada pelos ids das obras, e o agrupamento é feito no servidor.
// Devolve um Map: id da obra → compras dela (obra sem compras = lista vazia).
export async function listarComprasPorObra(
  obras: { id: string; dataInicioProducao: string | null }[],
): Promise<Map<string, CompraNaObra[]>> {
  const porObra = new Map<string, CompraNaObra[]>(obras.map((obra) => [obra.id, []]));
  // Sem obras, não há o que buscar: nem vai ao banco.
  if (obras.length === 0) return porObra;

  const supabase = await criarClienteServidor();
  // Os ids vão na URL do pedido (.in): com centenas de obras, a URL ficaria
  // grande demais para o servidor. Por isso vão em lotes de 100 ids
  // (≈ 3,7 KB de URL), e cada lote em páginas de 1.000 compras
  // (buscarTodasAsLinhas). Continua sem N+1: 300 obras = 3 consultas.
  const ids = obras.map((obra) => obra.id);
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_POR_LOTE) lotes.push(ids.slice(i, i + IDS_POR_LOTE));
  const respostas = await Promise.all(
    lotes.map((lote) =>
      buscarTodasAsLinhas((de, ate) =>
        supabase
          .from("compras")
          .select(COLUNAS)
          .in("obra_id", lote)
          .order("id", { ascending: true })
          .range(de, ate)
          .overrideTypes<LinhaCompra[], { merge: false }>(),
      ),
    ),
  );
  const error = respostas.find((resposta) => resposta.error)?.error ?? null;
  const data = respostas.flatMap((resposta) => resposta.data ?? []);

  if (error) {
    log.error("falha ao listar compras das obras", {
      requestId: await obterRequestId(),
      rota: "/obras",
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar as compras.");
  }

  const inicioPorObra = new Map(obras.map((obra) => [obra.id, obra.dataInicioProducao]));
  for (const linha of data) {
    porObra.get(linha.obra_id)?.push(converterLinha(linha, inicioPorObra.get(linha.obra_id) ?? null));
  }
  for (const [id, compras] of porObra) porObra.set(id, ordenarCompras(compras));
  return porObra;
}
