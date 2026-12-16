// Agenda da semana (Etapa 4): os compromissos de cada dia. Função PURA.
//
// A Agenda não tem dados próprios nem ações: ela é calculada, a cada acesso,
// das datas que já existem (obras, compras e parcelas), com o "hoje" de São
// Paulo vindo de fora. Nada é inventado: um evento só existe se a data está
// no banco ou sai das regras atuais (a chegada prevista = pedido + prazo).
//
// Estado de cada evento, sempre pelas regras que já existem (nunca só pela
// data; no próprio dia nada é atrasado):
// - contramarco e medição: concluído quando a etapa aconteceu (etapaAconteceu);
// - início da produção e entrega: concluído quando há a data REAL, e então o
//   evento fica só na data real, com o planejado/contrato no detalhe;
// - chegada de material: concluída com a chegada real; senão, na chegada
//   prevista (a mesma da ficha e do cronograma); sem pedido, não há evento;
// - parcela (filtro opcional): recebida = concluída na data do recebimento;
//   senão, no vencimento (vencida = atrasada, pelo estadoDaParcela).
// Sem duplicados: cada obra/tipo (e cada compra e parcela) gera UM evento.
// A Instalação não entra (pergunta em aberto para a empresa).
//
// Datas como texto "aaaa-mm-dd": comparar texto = comparar datas, sem fuso.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { chegadaPrevista } from "../compras/datas";
import { centavosDeDecimal, formatarCentavos } from "../financeiro/dinheiro";
import { estadoDaParcela } from "../financeiro/parcelas";
import { hrefDaAba, type Aba } from "../obras/abas";
import { formatarData } from "../obras/datas";
import { etapaAconteceu, type EtapaComData, type ObraParaSituacao } from "../obras/situacao";

export type ObraParaAgenda = ObraParaSituacao & { id: string; nomeCliente: string; endereco: string };

export type CompraParaAgenda = {
  compraId: string;
  obraId: string;
  nomeMaterial: string;
  prazoDias: number;
  pedido: string | null;
  chegada: string | null;
};

export type ParcelaParaAgenda = {
  parcelaId: string;
  obraId: string;
  valor: string; // decimal em texto ("1500.00")
  vencimento: string;
  recebidaEm: string | null;
};

// A ordem aqui é a ordem dentro de cada dia.
export const TIPOS_DE_EVENTO = ["contramarco", "medicao", "producao", "entrega", "chegada", "parcela"] as const;
export type TipoEvento = (typeof TIPOS_DE_EVENTO)[number];
export type EstadoEvento = "previsto" | "concluido" | "atrasado";

export const ROTULO_TIPO: Record<TipoEvento, string> = {
  contramarco: "Contramarco",
  medicao: "Medição técnica",
  producao: "Início da produção",
  entrega: "Entrega (contrato)",
  chegada: "Chegada de material",
  parcela: "Parcela",
};

export const ROTULO_ESTADO_EVENTO: Record<EstadoEvento, string> = {
  previsto: "Previsto",
  concluido: "Concluído",
  atrasado: "Atrasado",
};

export type EventoAgenda = {
  chave: string; // única na semana (key do React)
  tipo: TipoEvento;
  estado: EstadoEvento;
  obraId: string;
  cliente: string;
  endereco: string;
  // Chegada: o material; parcela: o valor; produção/entrega já feitas: a
  // data planejada/do contrato; o resto: nada.
  detalhe: string | null;
  href: string;
};

export type DiaDaAgenda = { data: string; eventos: EventoAgenda[] };

const ABA_DO_TIPO: Record<TipoEvento, Aba> = {
  contramarco: "dados",
  medicao: "dados",
  producao: "dados",
  entrega: "dados",
  chegada: "compras",
  parcela: "financeiro",
};

// "2026-12-18" → "18/12".
const diaMes = (data: string) => formatarData(data).slice(0, 5);

// Previsto ou atrasado de algo que ainda não aconteceu: atrasa só no dia seguinte.
const pendente = (data: string, hoje: string): EstadoEvento => (data < hoje ? "atrasado" : "previsto");

type Bruto = Omit<EventoAgenda, "chave" | "obraId" | "cliente" | "endereco" | "href"> & { data: string; id: string };

function eventosDaObra(obra: ObraParaAgenda, hoje: string): Bruto[] {
  const eventos: Bruto[] = [];

  // Contramarco e medição: só existe uma data (a planejada, que depois de
  // avançar precisa ser ≤ hoje); o estado vem da etapa.
  const porEtapa: [EtapaComData & TipoEvento, string | null][] = [
    ["contramarco", obra.dataContramarco],
    ["medicao", obra.dataMedicao],
  ];
  for (const [tipo, data] of porEtapa) {
    if (!data) continue;
    const estado = etapaAconteceu(obra, tipo) ? "concluido" : pendente(data, hoje);
    eventos.push({ id: tipo, tipo, data, estado, detalhe: null });
  }

  // Início da produção e entrega: com a data real, um evento só, na real.
  const realOuPlanejado: [TipoEvento, string | null, string | null, string][] = [
    ["producao", obra.dataInicioProducaoReal, obra.dataInicioProducao, "Planejado"],
    ["entrega", obra.dataEntregaReal, obra.dataEntrega, "Contrato"],
  ];
  for (const [tipo, real, planejado, rotulo] of realOuPlanejado) {
    if (real) {
      const detalhe = planejado ? `${rotulo}: ${diaMes(planejado)}` : null;
      eventos.push({ id: tipo, tipo, data: real, estado: "concluido", detalhe });
    } else if (planejado) {
      eventos.push({ id: tipo, tipo, data: planejado, estado: pendente(planejado, hoje), detalhe: null });
    }
  }
  return eventos;
}

function eventoDaCompra(compra: CompraParaAgenda, hoje: string): Bruto | null {
  const base = { id: `chegada-${compra.compraId}`, tipo: "chegada" as const, detalhe: compra.nomeMaterial };
  if (compra.chegada) return { ...base, data: compra.chegada, estado: "concluido" };
  const prevista = chegadaPrevista(compra.pedido, compra.prazoDias);
  return prevista ? { ...base, data: prevista, estado: pendente(prevista, hoje) } : null;
}

function eventoDaParcela(parcela: ParcelaParaAgenda, hoje: string): Bruto {
  const detalhe = formatarCentavos(centavosDeDecimal(parcela.valor));
  const base = { id: `parcela-${parcela.parcelaId}`, tipo: "parcela" as const, detalhe };
  if (parcela.recebidaEm) return { ...base, data: parcela.recebidaEm, estado: "concluido" };
  const estado = estadoDaParcela(parcela, hoje) === "vencida" ? "atrasado" : "previsto";
  return { ...base, data: parcela.vencimento, estado };
}

const ordemTipo = (tipo: TipoEvento) => TIPOS_DE_EVENTO.indexOf(tipo);

function comparar(a: EventoAgenda, b: EventoAgenda): number {
  return (
    ordemTipo(a.tipo) - ordemTipo(b.tipo) ||
    a.cliente.localeCompare(b.cliente, "pt-BR") ||
    (a.detalhe ?? "").localeCompare(b.detalhe ?? "", "pt-BR") ||
    a.chave.localeCompare(b.chave)
  );
}

// dias: os 7 dias da semana (diasDaSemana). Devolve sempre os 7, cada um
// com os eventos dele (vazio quando não há nenhum).
export function eventosDaAgenda(
  dados: { obras: ObraParaAgenda[]; compras: CompraParaAgenda[]; parcelas: ParcelaParaAgenda[] },
  dias: string[],
  hoje: string,
  opcoes: { parcelas: boolean },
): DiaDaAgenda[] {
  const porDia = new Map<string, EventoAgenda[]>(dias.map((d) => [d, []]));
  const obras = new Map(dados.obras.map((o) => [o.id, o]));

  const incluir = (obraId: string, bruto: Bruto | null) => {
    const obra = obras.get(obraId);
    const lista = bruto ? porDia.get(bruto.data) : undefined;
    if (!obra || !bruto || !lista) return; // fora da semana ou obra fora da lista
    lista.push({
      chave: `${obraId}-${bruto.id}`,
      tipo: bruto.tipo,
      estado: bruto.estado,
      obraId,
      cliente: obra.nomeCliente,
      endereco: obra.endereco,
      detalhe: bruto.detalhe,
      href: hrefDaAba(obraId, ABA_DO_TIPO[bruto.tipo]),
    });
  };

  for (const obra of dados.obras) for (const e of eventosDaObra(obra, hoje)) incluir(obra.id, e);
  for (const compra of dados.compras) incluir(compra.obraId, eventoDaCompra(compra, hoje));
  if (opcoes.parcelas) for (const parcela of dados.parcelas) incluir(parcela.obraId, eventoDaParcela(parcela, hoje));

  return dias.map((data) => ({ data, eventos: (porDia.get(data) ?? []).sort(comparar) }));
}

export function totalDeEventos(dias: DiaDaAgenda[]): number {
  return dias.reduce((soma, d) => soma + d.eventos.length, 0);
}
