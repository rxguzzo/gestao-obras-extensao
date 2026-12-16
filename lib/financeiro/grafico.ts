// Gráfico "Recebido × a receber por mês" do /financeiro (Etapa 5). Função
// pura, em centavos inteiros, com o "hoje" de São Paulo injetado.
//
// Recorte temporal (documentado no CLAUDE.md e no DESIGN.md):
// - janela de 10 meses: os 6 meses anteriores, o mês atual e os 3 seguintes;
// - parcela RECEBIDA conta no mês da data de recebimento (recebida_em), que
//   é quando o dinheiro entrou, não no mês do vencimento;
// - parcela NÃO recebida conta no mês do vencimento: "vencido" se venceu
//   antes de hoje, "previsto" de hoje em diante (no próprio dia ainda não é
//   vencida, como em estadoDaParcela);
// - cada parcela entra em UM mês e em UMA série (sem duplicar);
// - fora da janela: as vencidas mais antigas e as que vencem depois do 3º
//   mês são contadas à parte (fora), para a tela avisar; recebimentos de
//   antes da janela são histórico e ficam de fora.

import { centavosDeDecimal, formatarCentavos } from "./dinheiro";

export const MESES_ANTES = 6;
export const MESES_DEPOIS = 3;

const ABREVIADOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const NOMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

export type TipoMes = "passado" | "atual" | "futuro";

export type Mes = { chave: string; rotulo: string; rotuloLongo: string; tipo: TipoMes };

export type MesGrafico = Mes & { recebido: number; vencido: number; previsto: number; total: number };

type ParcelaGrafico = { valor: string; vencimento: string; recebidaEm: string | null };

type Contagem = { quantidade: number; total: number };

export type Recebimentos = {
  meses: MesGrafico[];
  totais: { recebido: number; vencido: number; previsto: number };
  fora: { vencidasAntes: Contagem; depois: Contagem };
  maximo: number; // o maior total de um mês (escala do gráfico)
};

// Meses da janela, só com aritmética de calendário (sem new Date(): não
// depende do fuso do computador).
export function mesesDoGrafico(hoje: string): Mes[] {
  const ano = Number(hoje.slice(0, 4));
  const mes = Number(hoje.slice(5, 7)) - 1;
  const meses: Mes[] = [];
  for (let deslocamento = -MESES_ANTES; deslocamento <= MESES_DEPOIS; deslocamento++) {
    const indice = ano * 12 + mes + deslocamento;
    const a = Math.floor(indice / 12);
    const m = indice % 12;
    meses.push({
      chave: `${a}-${String(m + 1).padStart(2, "0")}`,
      rotulo: `${ABREVIADOS[m]}/${String(a % 100).padStart(2, "0")}`,
      rotuloLongo: `${NOMES[m]} de ${a}`,
      tipo: deslocamento < 0 ? "passado" : deslocamento === 0 ? "atual" : "futuro",
    });
  }
  return meses;
}

export function recebimentosPorMes(parcelas: ParcelaGrafico[], hoje: string): Recebimentos {
  const meses: MesGrafico[] = mesesDoGrafico(hoje).map((m) => ({ ...m, recebido: 0, vencido: 0, previsto: 0, total: 0 }));
  const porChave = new Map(meses.map((m) => [m.chave, m]));
  const primeira = meses[0].chave;
  const ultima = meses[meses.length - 1].chave;
  const fora = { vencidasAntes: { quantidade: 0, total: 0 }, depois: { quantidade: 0, total: 0 } };

  for (const parcela of parcelas) {
    const valor = centavosDeDecimal(parcela.valor);
    if (parcela.recebidaEm) {
      const mes = porChave.get(parcela.recebidaEm.slice(0, 7));
      if (mes) mes.recebido += valor;
      continue;
    }
    const chave = parcela.vencimento.slice(0, 7);
    const mes = porChave.get(chave);
    if (mes) {
      if (parcela.vencimento < hoje) mes.vencido += valor;
      else mes.previsto += valor;
    } else if (chave < primeira) {
      fora.vencidasAntes.quantidade++;
      fora.vencidasAntes.total += valor;
    } else if (chave > ultima) {
      fora.depois.quantidade++;
      fora.depois.total += valor;
    }
  }

  const totais = { recebido: 0, vencido: 0, previsto: 0 };
  for (const mes of meses) {
    mes.total = mes.recebido + mes.vencido + mes.previsto;
    totais.recebido += mes.recebido;
    totais.vencido += mes.vencido;
    totais.previsto += mes.previsto;
  }
  return { meses, totais, fora, maximo: Math.max(0, ...meses.map((m) => m.total)) };
}

// Topo "redondo" do eixo, com 4 divisões: o menor passo da série 1, 2, 2,5
// e 5 × 10ⁿ reais em que 4 passos cobrem o maior valor. Nunca zero, e o
// passo é sempre de reais inteiros (o eixo mostra reais sem centavos):
// mínimo R$ 1, e o 2,5 só a partir de R$ 25.
export function escalaDoGrafico(maximo: number): { topo: number; marcas: number[] } {
  const alvo = Math.max(maximo, 1) / 4; // em centavos
  let potencia = 100; // R$ 1
  while (potencia * 10 <= alvo) potencia *= 10;
  const fatores = potencia >= 1000 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  const passo = fatores.map((f) => f * potencia).find((p) => p >= alvo) ?? potencia * 10;
  return { topo: passo * 4, marcas: [0, 1, 2, 3, 4].map((i) => i * passo) };
}

// Rótulo curto em cima das barras e no eixo: reais sem centavos
// ("R$ 82.500"). Os valores exatos ficam na tabela equivalente.
export function formatarReaisCurto(centavos: number): string {
  return formatarCentavos(Math.round(centavos / 100) * 100).replace(/,00$/, "");
}
