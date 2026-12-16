// Aba Compras da ficha (mockup docs/mockups/ficha/02-compras-desktop.png):
// a trilha Pedido → A caminho → Chegou de cada compra, a próxima ação e os
// números do topo. Funções PURAS: só mostram os estados que já existem
// (estadoDaCompra, Tarefa 5a/6b); nenhuma regra nova.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { centavosDeDecimal, somarCentavos } from "../financeiro/dinheiro";
import { formatarData } from "../obras/datas";
import { chegadaPrevista, somarDias } from "./datas";
import type { EstadoCompra } from "./estado";

const dm = (data: string) => formatarData(data).slice(0, 5); // "2026-11-20" → "20/11"

type CompraDaTrilha = {
  prazoDias: number;
  dataIniciar: string | null;
  pedido: string | null;
  chegada: string | null;
};

export type PassoTrilha = {
  passo: "pedido" | "a_caminho" | "chegou";
  rotulo: string;
  // feito = já aconteceu; atual = é o que falta agora; futuro = depois.
  situacao: "feito" | "atual" | "futuro";
  detalhe: string | null; // a data do passo, em texto ("20/11", "previsto 30/11")
  atencao: boolean; // pedido esquecido ou chegada atrasada (warning, nunca só cor)
};

export function trilhaDaCompra(compra: CompraDaTrilha, estado: EstadoCompra): PassoTrilha[] {
  // A mesma chegada prevista da ficha e do cronograma: com pedido, pedido +
  // prazo; sem pedido, iniciar + prazo.
  const prevista =
    chegadaPrevista(compra.pedido, compra.prazoDias) ??
    (compra.dataIniciar ? somarDias(compra.dataIniciar, compra.prazoDias) : null);

  // Aguardando medição: o pedido ainda não pode ser feito, então nenhum
  // passo é o "atual" (a tela explica com o texto de sempre).
  const situacaoPedido = compra.pedido ? "feito" : estado === "aguardando_medicao" ? "futuro" : "atual";
  const situacaoCaminho = compra.chegada ? "feito" : compra.pedido ? "atual" : "futuro";

  return [
    {
      passo: "pedido",
      rotulo: "Pedido",
      situacao: situacaoPedido,
      detalhe: compra.pedido ? dm(compra.pedido) : compra.dataIniciar ? `iniciar ${dm(compra.dataIniciar)}` : null,
      atencao: estado === "pedido_esquecido",
    },
    {
      passo: "a_caminho",
      rotulo: "A caminho",
      situacao: situacaoCaminho,
      detalhe: prevista ? `previsto ${dm(prevista)}` : null,
      atencao: estado === "chegada_atrasada",
    },
    {
      passo: "chegou",
      rotulo: "Chegou",
      situacao: compra.chegada ? "feito" : "futuro",
      detalhe: compra.chegada ? dm(compra.chegada) : null,
      atencao: false,
    },
  ];
}

// A próxima ação, que fica à vista como botão (o resto vai para o ⋯):
// "Pedido feito" ou "Marcar chegada"; "aguardando" = o texto "Pedido a
// partir de Planejamento e compras"; null = já chegou (só o ⋯).
export function acaoDaCompra(estado: EstadoCompra): "pedido" | "chegada" | "aguardando" | null {
  switch (estado) {
    case "a_pedir":
    case "pedido_esquecido":
      return "pedido";
    case "a_caminho":
    case "chegada_atrasada":
      return "chegada";
    case "aguardando_medicao":
      return "aguardando";
    case "chegou":
      return null;
  }
}

export type ResumoAbaCompras = {
  total: number;
  chegaram: number;
  aCaminho: number; // com pedido e sem chegada (inclui as atrasadas)
  custo: number; // centavos: soma das compras COM valor
  comValor: number;
  // A chegada prevista mais cedo entre as que têm pedido e não chegaram.
  proximaChegada: { material: string; data: string; atrasada: boolean } | null;
};

// Números do topo da aba (card escuro "Custo de material" e os 3 cards
// pequenos). `estados` na mesma ordem das compras (já calculados na tela).
export function resumoDaAbaCompras(
  compras: (CompraDaTrilha & { nomeMaterial: string; valor: string | null })[],
  estados: EstadoCompra[],
  hoje: string,
): ResumoAbaCompras {
  const comValor = compras.filter((c) => c.valor !== null);
  let proxima: ResumoAbaCompras["proximaChegada"] = null;
  for (const c of compras) {
    const data = c.chegada ? null : chegadaPrevista(c.pedido, c.prazoDias);
    // Empate: fica a primeira da lista (a ordem da tela).
    if (data && (!proxima || data < proxima.data)) {
      // No próprio dia previsto ainda não é atraso (a mesma regra do estado).
      proxima = { material: c.nomeMaterial, data, atrasada: data < hoje };
    }
  }
  return {
    total: compras.length,
    chegaram: estados.filter((e) => e === "chegou").length,
    aCaminho: estados.filter((e) => e === "a_caminho" || e === "chegada_atrasada").length,
    custo: somarCentavos(comValor.map((c) => centavosDeDecimal(c.valor as string))),
    comValor: comValor.length,
    proximaChegada: proxima,
  };
}
