// Estado de cada compra (Tarefa 5a; ver "Situação da obra" no CLAUDE.md).
// Função PURA: "hoje" vem de fora (o dia em São Paulo, lido pela página).
// Comparar "aaaa-mm-dd" como texto = comparar as datas.
//
// Import relativo porque o Vitest não conhece o atalho "@/".

import { antesDoPlanejamento, type Etapa } from "../obras/etapas";
import { chegadaPrevista } from "./datas";

export type EstadoCompra =
  | "aguardando_medicao"
  | "a_pedir"
  | "pedido_esquecido"
  | "a_caminho"
  | "chegada_atrasada"
  | "chegou";

// Texto de cada estado na tela (sempre junto com a cor, nunca só a cor).
export const ROTULO_ESTADO: Record<EstadoCompra, string> = {
  aguardando_medicao: "Aguardando medição",
  a_pedir: "A pedir",
  pedido_esquecido: "Pedido esquecido",
  a_caminho: "A caminho",
  chegada_atrasada: "Chegada atrasada",
  chegou: "Chegou",
};

// A ordem dos "if" importa: o que já aconteceu (chegada, pedido) decide
// antes das datas planejadas. A etapa da obra entra na Tarefa 6b: antes de
// Planejamento e compras o pedido não pode ser feito, então uma compra sem
// pedido não está "a pedir" nem "esquecida", está aguardando a medição.
export function estadoDaCompra(
  compra: { pedido: string | null; chegada: string | null },
  prazoDias: number,
  dataIniciarEfetiva: string | null,
  hoje: string,
  etapa: Etapa,
): EstadoCompra {
  if (compra.chegada) return "chegou";

  const prevista = chegadaPrevista(compra.pedido, prazoDias);
  if (prevista) {
    // No próprio dia previsto o material ainda pode chegar: só no dia seguinte atrasa.
    return prevista < hoje ? "chegada_atrasada" : "a_caminho";
  }

  // Sem pedido e a obra antes do Planejamento: ainda não dá para pedir.
  // (Uma compra que JÁ tem pedido, de antes da regra, decidiu acima.)
  if (antesDoPlanejamento(etapa)) return "aguardando_medicao";

  // Sem pedido. No próprio dia da data de iniciar ainda dá para pedir.
  // Sem data (sem início da produção e sem ajuste), não há como esquecer.
  if (dataIniciarEfetiva && dataIniciarEfetiva < hoje) return "pedido_esquecido";
  return "a_pedir";
}
