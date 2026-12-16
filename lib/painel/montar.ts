// Painel de Início (Tarefa 5b): "O que fazer hoje", "Próximas datas" e
// "Obras atrasadas". Função PURA: recebe as obras e as compras lidas do
// banco (duas consultas, sem N+1) e o "hoje" de São Paulo. Nada é guardado.
//
// Reaproveita as regras da 5a (estadoDaCompra, situacaoDaObra,
// etapaAconteceu, faltaCadastrarCompras) em vez de repeti-las.
// Comparar "aaaa-mm-dd" como texto = comparar as datas.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { chegadaPrevista, somarDias } from "../compras/datas";
import { estadoDaCompra } from "../compras/estado";
import { centavosDeDecimal, formatarCentavos } from "../financeiro/dinheiro";
import { estadoDaParcela } from "../financeiro/parcelas";
import type { Aba } from "../obras/abas";
import { formatarData } from "../obras/datas";
import {
  etapaAconteceu,
  faltaCadastrarCompras,
  situacaoDaObra,
  type CompraParaSituacao,
  type EtapaComData,
  type ObraParaSituacao,
} from "../obras/situacao";

export type ObraParaPainel = ObraParaSituacao & { id: string; nomeCliente: string; endereco: string };
export type CompraParaPainel = CompraParaSituacao;

// Etapa 5: parcela a receber, já com a obra (cliente e endereço). Vem de
// TODAS as obras, também as entregues e concluídas: o pagamento costuma vir
// depois da entrega, e uma parcela vencida não pode sumir do Início.
export type ParcelaParaPainel = {
  parcelaId: string;
  obraId: string;
  cliente: string;
  endereco: string;
  valor: string; // decimal em texto ("1500.00")
  vencimento: string;
  recebidaEm: string | null;
};

export type TipoItem =
  | "chegada_atrasada"
  | "pedido_esquecido"
  | "parcela_vencida"
  | "cadastrar_compras"
  | EtapaComData
  | "pedido"
  | "parcela";

export type ItemPainel = {
  tipo: TipoItem;
  obraId: string;
  cliente: string;
  endereco: string;
  material: string | null; // só nas compras
  // Chegada atrasada: a chegada prevista; pedido esquecido: a data de iniciar
  // que passou; itens do dia: o próprio dia; "cadastrar compras": sem data.
  data: string | null;
  // Só nas parcelas (Etapa 5): o valor e o id (duas parcelas da mesma obra
  // podem vencer no mesmo dia).
  valor?: string;
  parcelaId?: string;
};

export type DiaDoPainel = { data: string; itens: ItemPainel[] };

export type ObraAtrasada = {
  obraId: string;
  cliente: string;
  endereco: string;
  motivo: string; // o mais grave (situacaoDaObra)
};

// "O que fazer hoje" em duas partes (6a): o que ficou para trás (chegadas
// atrasadas, pedidos esquecidos, "Cadastrar compras") e o que é de hoje.
export type OQueFazerHoje = { ficouParaTras: ItemPainel[]; doDia: ItemPainel[] };

// Números dos 4 cards do Início (6a). Contados aqui, junto com o resto do
// painel, com as mesmas regras (situacaoDaObra e estadoDaCompra).
export type ResumoPainel = {
  emAndamento: number; // obras não concluídas (inclui as entregues em Instalação)
  noPrazo: number;
  atrasadas: number;
  entregaVencida: number; // das atrasadas, quantas com a entrega do contrato vencida
  emRisco: number;
  pedidosHoje: number; // PEDIDOS (não obras): "Fazer pedido" de hoje + esquecidos
  pedidosEsquecidos: number;
};

export type Painel = { hoje: OQueFazerHoje; proximas: DiaDoPainel[]; atrasadas: ObraAtrasada[]; resumo: ResumoPainel };

// "Próximas datas": de amanhã até hoje + 7, intervalo FECHADO (7 dias).
const DIAS_PROXIMAS = 7;

// Ordem dentro de um dia: as etapas (da mais grave para a menos grave) e
// depois os pedidos. Pedidos do mesmo dia ficam juntos (obras diferentes
// lado a lado), por material e depois por cliente.
const ORDEM_DO_DIA: Record<EtapaComData | "pedido" | "parcela", number> = {
  entrega: 0,
  producao: 1,
  medicao: 2,
  contramarco: 3,
  pedido: 4,
  parcela: 5,
};

// "Ficou para trás", no empate de data: chegada atrasada, pedido esquecido e
// por último a parcela vencida (as compras travam a obra; a parcela, não).
const ORDEM_ATRASADO: Partial<Record<TipoItem, number>> = {
  chegada_atrasada: 0,
  pedido_esquecido: 1,
  parcela_vencida: 2,
};

const compararTexto = (a: string, b: string) => a.localeCompare(b, "pt-BR");
const compararData = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function ordenarDoDia(a: ItemPainel, b: ItemPainel): number {
  const tipoA = ORDEM_DO_DIA[a.tipo as EtapaComData | "pedido" | "parcela"];
  const tipoB = ORDEM_DO_DIA[b.tipo as EtapaComData | "pedido" | "parcela"];
  if (tipoA !== tipoB) return tipoA - tipoB;
  return compararTexto(a.material ?? "", b.material ?? "") || compararTexto(a.cliente, b.cliente);
}

export function montarPainel(
  obras: ObraParaPainel[],
  comprasPorObra: Map<string, CompraParaPainel[]>,
  hoje: string,
  parcelas: ParcelaParaPainel[] = [],
): Painel {
  const limite = somarDias(hoje, DIAS_PROXIMAS);
  const atrasados: ItemPainel[] = []; // chegadas atrasadas e pedidos esquecidos
  const cadastrar: ItemPainel[] = [];
  const comData: ItemPainel[] = []; // etapas e pedidos com data de hoje em diante
  const atrasadas: (ObraAtrasada & { entregaAtrasada: boolean; dataEntrega: string })[] = [];
  const resumo: ResumoPainel = {
    emAndamento: 0,
    noPrazo: 0,
    atrasadas: 0,
    entregaVencida: 0,
    emRisco: 0,
    pedidosHoje: 0,
    pedidosEsquecidos: 0,
  };

  for (const obra of obras) {
    if (obra.etapa === "concluida") continue; // por segurança: a página já manda só as em andamento
    const compras = comprasPorObra.get(obra.id) ?? [];
    const situacao = situacaoDaObra(obra, compras, hoje);

    // Cards: a obra entregue em Instalação conta só em "em andamento".
    resumo.emAndamento += 1;
    if (situacao.tipo === "no_prazo") resumo.noPrazo += 1;
    if (situacao.tipo === "em_risco") resumo.emRisco += 1;

    // Obra entregue (Instalação ou Concluída) não aparece em nenhuma seção.
    if (etapaAconteceu(obra, "entrega")) continue;

    const item = (tipo: TipoItem, data: string | null, material: string | null = null): ItemPainel => ({
      tipo,
      obraId: obra.id,
      cliente: obra.nomeCliente,
      endereco: obra.endereco,
      material,
      data,
    });

    // Compras: o estado da 5a decide. "Fazer pedido" só para compra SEM
    // pedido (estado a_pedir) e com data: compra com pedido feito não entra.
    for (const compra of compras) {
      const estado = estadoDaCompra(compra, compra.prazoDias, compra.dataIniciar, hoje, obra.etapa);
      if (estado === "chegada_atrasada") {
        atrasados.push(item("chegada_atrasada", chegadaPrevista(compra.pedido, compra.prazoDias), compra.nomeMaterial));
      } else if (estado === "pedido_esquecido") {
        atrasados.push(item("pedido_esquecido", compra.dataIniciar, compra.nomeMaterial));
      } else if (estado === "a_pedir" && compra.dataIniciar) {
        comData.push(item("pedido", compra.dataIniciar, compra.nomeMaterial));
      }
    }

    if (faltaCadastrarCompras(obra.etapa, compras)) cadastrar.push(item("cadastrar_compras", null));

    // Datas planejadas das etapas que ainda não aconteceram. As que já
    // passaram (vencidas) não entram aqui: aparecem em "Obras atrasadas".
    const etapas: [EtapaComData, string | null][] = [
      ["entrega", obra.dataEntrega],
      ["producao", obra.dataInicioProducao],
      ["medicao", obra.dataMedicao],
      ["contramarco", obra.dataContramarco],
    ];
    for (const [etapa, data] of etapas) {
      if (data && !etapaAconteceu(obra, etapa)) comData.push(item(etapa, data));
    }

    if (situacao.tipo === "atrasada" && obra.dataEntrega) {
      atrasadas.push({
        obraId: obra.id,
        cliente: obra.nomeCliente,
        endereco: obra.endereco,
        motivo: situacao.motivos[0],
        entregaAtrasada: obra.dataEntrega < hoje,
        dataEntrega: obra.dataEntrega,
      });
    }
  }

  // Parcelas (Etapa 5): vencida → "Ficou para trás"; com vencimento de hoje
  // em diante → "Hoje" ou "Próximas datas", como as datas das etapas.
  // Recebidas não entram. Não mexem nos cards (eles contam obras e pedidos).
  for (const parcela of parcelas) {
    const estado = estadoDaParcela(parcela, hoje);
    if (estado === "recebida") continue;
    const item: ItemPainel = {
      tipo: estado === "vencida" ? "parcela_vencida" : "parcela",
      obraId: parcela.obraId,
      cliente: parcela.cliente,
      endereco: parcela.endereco,
      material: null,
      data: parcela.vencimento,
      valor: parcela.valor,
      parcelaId: parcela.parcelaId,
    };
    (estado === "vencida" ? atrasados : comData).push(item);
  }

  // O que fazer hoje: primeiro o que já passou (mais antigo primeiro; no
  // empate, chegada atrasada, pedido esquecido e parcela vencida), depois
  // "cadastrar compras" (por cliente), depois o que é do dia.
  atrasados.sort(
    (a, b) =>
      compararData(a.data ?? "", b.data ?? "") ||
      (ORDEM_ATRASADO[a.tipo] ?? 0) - (ORDEM_ATRASADO[b.tipo] ?? 0) ||
      compararTexto(a.material ?? "", b.material ?? "") ||
      compararTexto(a.cliente, b.cliente),
  );
  cadastrar.sort((a, b) => compararTexto(a.cliente, b.cliente));
  const doDia = comData.filter((item) => item.data === hoje).sort(ordenarDoDia);

  resumo.atrasadas = atrasadas.length;
  resumo.entregaVencida = atrasadas.filter((obra) => obra.entregaAtrasada).length;
  resumo.pedidosEsquecidos = atrasados.filter((item) => item.tipo === "pedido_esquecido").length;
  resumo.pedidosHoje = doDia.filter((item) => item.tipo === "pedido").length + resumo.pedidosEsquecidos;

  // Próximas datas: de amanhã até hoje + 7 (intervalo fechado), por dia.
  const porDia = new Map<string, ItemPainel[]>();
  for (const item of comData) {
    if (!item.data || item.data <= hoje || item.data > limite) continue;
    porDia.set(item.data, [...(porDia.get(item.data) ?? []), item]);
  }
  const proximas = [...porDia.entries()]
    .sort(([a], [b]) => compararData(a, b))
    .map(([data, itens]) => ({ data, itens: itens.sort(ordenarDoDia) }));

  // Obras atrasadas: entrega atrasada primeiro; dentro de cada grupo, pela
  // entrega do contrato (a mais antiga, ou a mais próxima, primeiro).
  atrasadas.sort(
    (a, b) => Number(b.entregaAtrasada) - Number(a.entregaAtrasada) || compararData(a.dataEntrega, b.dataEntrega),
  );

  return {
    hoje: { ficouParaTras: [...atrasados, ...cadastrar], doDia },
    proximas,
    atrasadas: atrasadas.map(({ obraId, cliente, endereco, motivo }) => ({ obraId, cliente, endereco, motivo })),
    resumo,
  };
}

// "2026-11-10" → "10/11".
const diaMes = (data: string | null) => (data ? formatarData(data).slice(0, 5) : "");

const TITULO_ETAPA: Record<EtapaComData, string> = {
  contramarco: "Contramarco",
  medicao: "Medição técnica",
  producao: "Início da produção",
  entrega: "Entrega (contrato)",
};

// Espaço inseparável depois do "R$": em colunas estreitas ("Próximas
// datas"), o "R$" não fica sozinho no fim da linha.
const valorDoItem = (item: ItemPainel) =>
  formatarCentavos(centavosDeDecimal(item.valor ?? "0")).replace("R$ ", "R$ ");

// Em qual aba da ficha o item abre (?aba=): compras na aba Compras,
// parcelas no Financeiro, datas das etapas em Dados da obra.
export function abaDoItem(tipo: TipoItem): Aba {
  switch (tipo) {
    case "pedido":
    case "pedido_esquecido":
    case "chegada_atrasada":
    case "cadastrar_compras":
      return "compras";
    case "parcela":
    case "parcela_vencida":
      return "financeiro";
    default:
      return "dados";
  }
}

// O que mostrar em cada item. "atrasado" = já passou (cor de aviso).
export function textoDoItem(item: ItemPainel): { titulo: string; atrasado: boolean } {
  switch (item.tipo) {
    case "chegada_atrasada":
      return { titulo: `Chegada atrasada: ${item.material} (prevista ${diaMes(item.data)})`, atrasado: true };
    case "pedido_esquecido":
      return { titulo: `Pedido esquecido: ${item.material} (era ${diaMes(item.data)})`, atrasado: true };
    case "cadastrar_compras":
      return { titulo: "Cadastrar compras", atrasado: true };
    case "pedido":
      return { titulo: `Fazer pedido: ${item.material}`, atrasado: false };
    case "parcela_vencida":
      return { titulo: `Parcela vencida: ${valorDoItem(item)} (venceu ${diaMes(item.data)})`, atrasado: true };
    case "parcela":
      return { titulo: `Receber parcela: ${valorDoItem(item)}`, atrasado: false };
    default:
      return { titulo: TITULO_ETAPA[item.tipo], atrasado: false };
  }
}
