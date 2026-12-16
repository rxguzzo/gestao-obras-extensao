// As etapas de uma obra, na ordem do fluxo (ver "Fluxo de uma obra" no
// CLAUDE.md). Este é o ÚNICO lugar com essa lista: telas, validação e
// server actions usam daqui. O CHECK da migration repete os mesmos ids.

export const ETAPAS = [
  { id: "contramarco", rotulo: "Contramarco" },
  { id: "medicao", rotulo: "Medição técnica" },
  { id: "planejamento_compras", rotulo: "Planejamento e compras" },
  { id: "producao", rotulo: "Produção" },
  { id: "entrega", rotulo: "Entrega" },
  { id: "instalacao", rotulo: "Instalação" },
  { id: "concluida", rotulo: "Concluída" },
] as const;

// "as const" acima faz o TypeScript conhecer cada id exato; daqui sai o tipo
// Etapa = "contramarco" | "medicao" | ... (e não um string qualquer).
export type Etapa = (typeof ETAPAS)[number]["id"];

export const TOTAL_ETAPAS = ETAPAS.length;

// Texto vindo do banco ou do navegador é só string; antes de tratar como
// Etapa, confirmamos que é mesmo um dos 7 ids.
export function ehEtapa(valor: string): valor is Etapa {
  return ETAPAS.some((etapa) => etapa.id === valor);
}

export function rotuloEtapa(etapa: Etapa): string {
  return ETAPAS.find((e) => e.id === etapa)!.rotulo;
}

// Posição de 1 a 7 (para "2 de 7" e para a barra de segmentos).
export function numeroEtapa(etapa: Etapa): number {
  return ETAPAS.findIndex((e) => e.id === etapa) + 1;
}

// Antes de Planejamento e compras (Contramarco ou Medição) o pedido de
// compra ainda não pode ser feito (Tarefa 6b). Um lugar só para esse
// limite: o estado da compra e a regra das actions usam esta função.
export function antesDoPlanejamento(etapa: Etapa): boolean {
  return numeroEtapa(etapa) < numeroEtapa("planejamento_compras");
}

// Etapa seguinte no fluxo, ou null quando a obra já está concluída
// (concluída é a última: não há para onde avançar).
export function proximaEtapa(etapa: Etapa): Etapa | null {
  const indice = ETAPAS.findIndex((e) => e.id === etapa);
  return indice < ETAPAS.length - 1 ? ETAPAS[indice + 1].id : null;
}

// Como cada etapa aparece no stepper, comparando com a etapa atual da obra:
// antes dela = concluída, ela mesma = atual, depois = futura.
export type SituacaoEtapa = "concluida" | "atual" | "futura";

export function situacaoDaEtapa(etapa: Etapa, atual: Etapa): SituacaoEtapa {
  const posicao = numeroEtapa(etapa);
  const posicaoAtual = numeroEtapa(atual);
  if (posicao < posicaoAtual) return "concluida";
  return posicao === posicaoAtual ? "atual" : "futura";
}
