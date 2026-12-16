// Cronograma da ficha da obra (Tarefa 6b). Função PURA: transforma as datas
// em posições (% da largura), sem biblioteca de gráfico. A tela só desenha.
//
// Período: da segunda-feira da menor data até 3 dias depois da maior
// (folga para o losango da entrega não ficar cortado na borda). Entram
// todas as datas da obra (planejadas e realizadas), as das compras e HOJE,
// para a linha "Hoje" aparecer sempre, mesmo numa obra atrasada.
// Comparar "aaaa-mm-dd" como texto = comparar as datas.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { chegadaPrevista, somarDias } from "../compras/datas";
import { estadoDaCompra, type EstadoCompra } from "../compras/estado";
import { diasEntre } from "./datas";
import { etapaAconteceu, type CompraParaSituacao, type ObraParaSituacao } from "./situacao";

// A entrega do contrato é obrigatória (Tarefa 4a): aqui ela nunca é null.
export type ObraParaCronograma = ObraParaSituacao & { dataEntrega: string };
export type CompraParaCronograma = CompraParaSituacao;

// Cor da barra da compra: chegou (success), previsto (contorno bronze) ou
// atenção (warning; pedido esquecido ou chegada atrasada).
export type TomCompra = "chegou" | "previsto" | "atencao";

export type MarcaRegua = { data: string; pos: number };
export type Marco = { tipo: "contramarco" | "medicao"; data: string; pos: number; aconteceu: boolean };
export type BarraCompra = {
  material: string;
  estado: EstadoCompra;
  tom: TomCompra;
  // null = compra sem data (sem início da produção e sem ajuste): sem barra.
  inicio: string | null;
  fim: string | null; // chegada real (chegou) ou prevista
  chegou: boolean;
  esquerda: number | null; // %
  largura: number | null; // %
};
export type BarraProducao = { inicio: string; fim: string; inicioReal: boolean; esquerda: number; largura: number };
export type MarcoEntrega = { contrato: string; pos: number; realizada: string | null; posRealizada: number | null };

export type Cronograma = {
  inicio: string;
  fim: string;
  hoje: MarcaRegua;
  marcas: MarcaRegua[];
  marcos: Marco[];
  compras: BarraCompra[];
  producao: BarraProducao | null;
  entrega: MarcoEntrega;
};

const FOLGA_FINAL = 3;
// Mais de 12 semanas no período: uma marcação a cada 2 semanas, para os
// rótulos da régua não se amontoarem.
const LIMITE_SEMANAL = 12 * 7;
// Uma segunda-feira conhecida, para achar o dia da semana só com diasEntre
// (sem Date e sem fuso). As datas do sistema são de 2020 em diante.
const SEGUNDA_DE_REFERENCIA = "2020-01-06";

function segundaFeiraAteh(data: string): string {
  const desdeSegunda = ((diasEntre(SEGUNDA_DE_REFERENCIA, data) % 7) + 7) % 7;
  return somarDias(data, -desdeSegunda);
}

const menor = (datas: string[]) => datas.reduce((a, b) => (b < a ? b : a));
const maior = (datas: string[]) => datas.reduce((a, b) => (b > a ? b : a));

const TOM: Record<EstadoCompra, TomCompra> = {
  chegou: "chegou",
  aguardando_medicao: "previsto",
  a_pedir: "previsto",
  a_caminho: "previsto",
  pedido_esquecido: "atencao",
  chegada_atrasada: "atencao",
};

// Datas de cada compra: começa na data de iniciar (ou no pedido, se ele foi
// feito antes); termina na chegada real, na prevista (pedido + prazo) ou,
// sem pedido, em iniciar + prazo.
function datasDaCompra(compra: CompraParaCronograma): { inicio: string; fim: string } | null {
  const comeco = [compra.dataIniciar, compra.pedido].filter((d): d is string => d !== null);
  if (comeco.length === 0) return null;
  const inicio = menor(comeco);
  const fim = compra.chegada ?? chegadaPrevista(compra.pedido, compra.prazoDias) ?? somarDias(inicio, compra.prazoDias);
  return { inicio, fim: fim < inicio ? inicio : fim };
}

export function montarCronograma(obra: ObraParaCronograma, compras: CompraParaCronograma[], hoje: string): Cronograma {
  const datasCompras = compras.map((compra) => ({ compra, datas: datasDaCompra(compra) }));
  const inicioProducao = obra.dataInicioProducaoReal ?? obra.dataInicioProducao;
  const fimProducao = obra.dataEntregaReal ?? obra.dataEntrega;

  const todas = [
    hoje,
    obra.dataEntrega,
    obra.dataContramarco,
    obra.dataMedicao,
    obra.dataInicioProducao,
    obra.dataInicioProducaoReal,
    obra.dataEntregaReal,
    ...datasCompras.flatMap(({ datas }) => (datas ? [datas.inicio, datas.fim] : [])),
  ].filter((d): d is string => !!d);

  const inicio = segundaFeiraAteh(menor(todas));
  const fim = somarDias(maior(todas), FOLGA_FINAL);
  const total = diasEntre(inicio, fim);
  const pos = (data: string) => (diasEntre(inicio, data) / total) * 100;

  // Régua: segundas-feiras, de 7 em 7 dias (ou de 14 em 14 se o período for longo).
  const passo = total > LIMITE_SEMANAL ? 14 : 7;
  const marcas: MarcaRegua[] = [];
  // "< fim" (e não "<="): uma marcação exatamente no fim cairia na folga, em
  // 100%, e a linha dela passaria da borda da caixa (rolagem horizontal).
  for (let data = inicio; data < fim; data = somarDias(data, passo)) marcas.push({ data, pos: pos(data) });

  const marcos: Marco[] = [];
  if (obra.dataContramarco) {
    marcos.push({ tipo: "contramarco", data: obra.dataContramarco, pos: pos(obra.dataContramarco), aconteceu: etapaAconteceu(obra, "contramarco") });
  }
  if (obra.dataMedicao) {
    marcos.push({ tipo: "medicao", data: obra.dataMedicao, pos: pos(obra.dataMedicao), aconteceu: etapaAconteceu(obra, "medicao") });
  }

  const barras: BarraCompra[] = datasCompras.map(({ compra, datas }) => {
    const estado = estadoDaCompra(compra, compra.prazoDias, compra.dataIniciar, hoje, obra.etapa);
    return {
      material: compra.nomeMaterial,
      estado,
      tom: TOM[estado],
      inicio: datas?.inicio ?? null,
      fim: datas?.fim ?? null,
      chegou: compra.chegada !== null,
      esquerda: datas ? pos(datas.inicio) : null,
      largura: datas ? pos(datas.fim) - pos(datas.inicio) : null,
    };
  });
  // Pela data de início da barra; sem data por último; empate pelo nome.
  barras.sort((a, b) => {
    if (a.inicio !== b.inicio) {
      if (a.inicio === null) return 1;
      if (b.inicio === null) return -1;
      return a.inicio < b.inicio ? -1 : 1;
    }
    return a.material.localeCompare(b.material, "pt-BR");
  });

  return {
    inicio,
    fim,
    hoje: { data: hoje, pos: pos(hoje) },
    marcas,
    marcos,
    compras: barras,
    producao: inicioProducao
      ? {
          inicio: inicioProducao,
          fim: fimProducao,
          inicioReal: obra.dataInicioProducaoReal !== null,
          esquerda: pos(inicioProducao),
          largura: Math.max(0, pos(fimProducao) - pos(inicioProducao)),
        }
      : null,
    entrega: {
      contrato: obra.dataEntrega,
      pos: pos(obra.dataEntrega),
      realizada: obra.dataEntregaReal,
      posRealizada: obra.dataEntregaReal ? pos(obra.dataEntregaReal) : null,
    },
  };
}

// Onde o rótulo fica em relação à marca: "esquerda" = o texto começa na
// marca; "centro" = centralizado nela; "direita" = o texto termina nela.
export type Alinhamento = "esquerda" | "centro" | "direita";

// Decide o alinhamento de um rótulo (data da régua, "Hoje", data de um
// marco) para ele não passar das bordas da área do tempo: um texto que
// passa da borda direita cria uma rolagem horizontal, e um que passa da
// esquerda fica cortado. Usa o alinhamento preferido quando ele cabe; senão,
// gruda o texto na marca pelo lado de dentro.
// posicao e largura em % da área do tempo (largura é uma estimativa: a
// tela passa a largura do texto em % da menor área possível).
export function alinharRotulo(posicao: number, largura: number, preferido: Alinhamento): Alinhamento {
  const limites: Record<Alinhamento, [number, number]> = {
    esquerda: [posicao, posicao + largura],
    centro: [posicao - largura / 2, posicao + largura / 2],
    direita: [posicao - largura, posicao],
  };
  const [inicio, fim] = limites[preferido];
  if (inicio >= 0 && fim <= 100) return preferido;
  return posicao < 50 ? "esquerda" : "direita";
}
