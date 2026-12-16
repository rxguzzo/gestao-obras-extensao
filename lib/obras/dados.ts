import { cache } from "react";
import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";
import { dataLocalDeTimestamp } from "./datas";
import { ehEtapa, type Etapa } from "./etapas";

// Leitura de obras no banco. Quem protege os dados é o RLS: sem login, o
// banco não devolve nenhuma linha.
//
// Detalhe do valor: pedimos "valor_fechado::text". Sem isso, o PostgREST
// manda o numeric como número de JavaScript (float), que pode virar
// 12500.499999...; como texto, chega exato ("12500.00").

export type ObraResumo = {
  id: string;
  nomeCliente: string;
  endereco: string;
  valorFechado: string; // decimal em texto, ex.: "12500.00"
  etapa: Etapa;
};

export type Obra = ObraResumo & {
  clienteId: string;
  dataContramarco: string | null; // "aaaa-mm-dd"
  dataMedicao: string | null;
  dataInicioProducao: string | null;
  dataEntrega: string; // obrigatória desde a Tarefa 4a
  // Realizado (Tarefa 4c-3): o que aconteceu de fato. O de cima é o planejado.
  dataInicioProducaoReal: string | null; // existe de Produção em diante
  dataEntregaReal: string | null; // existe de Instalação em diante
  cadastradaEm: string; // dia do cadastro em São Paulo, "aaaa-mm-dd"
};

// Formato bruto que o banco devolve (nomes das colunas).
type LinhaObra = {
  id: string;
  cliente_id: string;
  endereco: string;
  valor_fechado: string;
  etapa_atual: string;
  data_contramarco: string | null;
  data_medicao: string | null;
  data_inicio_producao: string | null;
  data_entrega: string;
  data_inicio_producao_real: string | null;
  data_entrega_real: string | null;
  criado_em: string;
  // "cliente:clientes(nome)" traz o nome do cliente junto, pela chave
  // estrangeira cliente_id (um "join" feito pelo PostgREST).
  cliente: { nome: string } | null;
};

const COLUNAS =
  "id, cliente_id, endereco, valor_fechado::text, etapa_atual, data_contramarco, data_medicao, " +
  "data_inicio_producao, data_entrega, data_inicio_producao_real, data_entrega_real, criado_em, " +
  "cliente:clientes(nome)";

function converterLinha(linha: LinhaObra): Obra {
  // O CHECK do banco garante que a etapa é válida; conferimos mesmo assim
  // para o TypeScript poder tratá-la como Etapa (e não um texto qualquer).
  if (!ehEtapa(linha.etapa_atual)) throw new Error("Etapa desconhecida vinda do banco.");
  return {
    id: linha.id,
    clienteId: linha.cliente_id,
    nomeCliente: linha.cliente?.nome ?? "",
    endereco: linha.endereco,
    valorFechado: linha.valor_fechado,
    etapa: linha.etapa_atual,
    dataContramarco: linha.data_contramarco,
    dataMedicao: linha.data_medicao,
    dataInicioProducao: linha.data_inicio_producao,
    dataEntrega: linha.data_entrega,
    dataInicioProducaoReal: linha.data_inicio_producao_real,
    dataEntregaReal: linha.data_entrega_real,
    cadastradaEm: dataLocalDeTimestamp(linha.criado_em),
  };
}

// Lista para a tela /obras, já separada. Ambas das mais recentes para as
// mais antigas (ainda não guardamos a data de conclusão).
export async function listarObras(): Promise<{ emAndamento: Obra[]; concluidas: Obra[] }> {
  const supabase = await criarClienteServidor();
  // Em páginas de 1.000 (limite do Supabase; ver lib/supabase/paginas.ts).
  // "id" desempata obras criadas no mesmo instante.
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("obras")
      .select(COLUNAS)
      .order("criado_em", { ascending: false })
      .order("id", { ascending: true })
      .range(de, ate)
      .overrideTypes<LinhaObra[], { merge: false }>(),
  );

  if (error) {
    // Só o código técnico; nunca endereço ou nome de cliente.
    log.error("falha ao listar obras", { requestId: await obterRequestId(), rota: "/obras", codigo: error.code });
    throw new Error("Não foi possível carregar as obras.");
  }

  const obras = data.map(converterLinha);
  return {
    emAndamento: obras.filter((obra) => obra.etapa !== "concluida"),
    concluidas: obras.filter((obra) => obra.etapa === "concluida"),
  };
}

// Número ao lado de "Obras" no menu (Tarefa 6a). O menu aparece em todas as
// páginas, então a consulta é a mais leve possível: head: true pede SÓ a
// contagem ao banco, sem trazer nenhuma linha. Se falhar, o menu mostra
// "Obras" sem número (null) em vez de derrubar a página inteira.
// cache(): o número aparece nos dois menus (lateral e celular), mas a
// consulta roda uma vez só por requisição.
export const contarObrasEmAndamento = cache(async (): Promise<number | null> => {
  const supabase = await criarClienteServidor();
  const { count, error } = await supabase
    .from("obras")
    .select("id", { count: "exact", head: true })
    .neq("etapa_atual", "concluida");

  if (error) {
    log.error("falha ao contar obras", { requestId: await obterRequestId(), rota: "layout", codigo: error.code });
    return null;
  }
  return count;
});

export async function buscarObra(id: string): Promise<Obra | null> {
  if (!ehUuid(id)) return null;

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("obras")
    .select(COLUNAS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<LinhaObra, { merge: false }>();

  if (error) {
    log.error("falha ao buscar obra", {
      requestId: await obterRequestId(),
      rota: "/obras/[id]",
      obraId: id,
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar a obra.");
  }
  return data ? converterLinha(data) : null;
}

// Obras de UM cliente (resumo financeiro na página do cliente), mais recentes
// primeiro. Um cliente tem poucas obras, mas usamos as páginas por padrão.
export async function listarObrasDoCliente(clienteId: string): Promise<Obra[]> {
  if (!ehUuid(clienteId)) return [];
  const supabase = await criarClienteServidor();
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("obras")
      .select(COLUNAS)
      .eq("cliente_id", clienteId)
      .order("criado_em", { ascending: false })
      .order("id", { ascending: true })
      .range(de, ate)
      .overrideTypes<LinhaObra[], { merge: false }>(),
  );

  if (error) {
    log.error("falha ao listar obras do cliente", {
      requestId: await obterRequestId(),
      rota: "/clientes/[id]/editar",
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar as obras do cliente.");
  }
  return data.map(converterLinha);
}
