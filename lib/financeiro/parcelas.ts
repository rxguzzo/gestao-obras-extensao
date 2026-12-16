// Regras do financeiro de uma obra (Etapa 5; ver "Financeiro" nas Regras de
// negócio do CLAUDE.md). Funções puras: recebem os dados e o "hoje" (dia em
// America/Sao_Paulo), nada de banco nem de relógio aqui dentro.
//
// Decisões PROVISÓRIAS (a confirmar com a empresa), concentradas aqui para
// serem fáceis de mudar:
// 1) a soma das parcelas diferente do valor fechado só gera AVISO
//    (textoDiferencaParcelas), nunca bloqueia;
// 2) cada parcela é recebida de uma vez (recebidaEm); pagamento parcial =
//    editar o valor e criar outra parcela com o restante;
// 3) o valor da compra é opcional: compras sem valor ficam fora do custo e
//    são contadas (comprasSemValor), e o lucro mostra que está incompleto.

import { diasEntre } from "../obras/datas";
import { centavosDeDecimal, formatarCentavos, somarCentavos } from "./dinheiro";

export type Parcela = {
  id: string;
  valor: string; // decimal do banco ("12500.00")
  vencimento: string; // "aaaa-mm-dd"
  recebidaEm: string | null; // "aaaa-mm-dd" ou null (a receber)
};

export type EstadoParcela = "recebida" | "vencida" | "vence_hoje" | "a_vencer";

// Texto de cada estado (tela e planilha usam o mesmo).
export const ROTULO_PARCELA: Record<EstadoParcela, string> = {
  recebida: "Recebida",
  vencida: "Vencida",
  vence_hoje: "Vence hoje",
  a_vencer: "A vencer",
};

// No próprio dia do vencimento a parcela ainda NÃO está vencida (como as
// datas das etapas: atraso só no dia seguinte).
export function estadoDaParcela(parcela: Pick<Parcela, "vencimento" | "recebidaEm">, hoje: string): EstadoParcela {
  if (parcela.recebidaEm) return "recebida";
  if (parcela.vencimento < hoje) return "vencida";
  if (parcela.vencimento === hoje) return "vence_hoje";
  return "a_vencer";
}

// Texto do selo na tabela de parcelas (mockup da ficha): o estado com os dias
// que faltam ("A vencer (8 dias)") ou de atraso ("Vencida (3 dias)").
export function rotuloDaParcela(parcela: Pick<Parcela, "vencimento" | "recebidaEm">, hoje: string): string {
  const estado = estadoDaParcela(parcela, hoje);
  if (estado !== "a_vencer" && estado !== "vencida") return ROTULO_PARCELA[estado];
  const dias = Math.abs(diasEntre(hoje, parcela.vencimento));
  return `${ROTULO_PARCELA[estado]} (${dias} ${dias === 1 ? "dia" : "dias"})`;
}

// Por vencimento; no empate, pelo id (a ordem não muda de uma leitura para outra).
export function ordenarParcelas<T extends Pick<Parcela, "id" | "vencimento">>(parcelas: T[]): T[] {
  return [...parcelas].sort((a, b) =>
    a.vencimento === b.vencimento ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.vencimento < b.vencimento ? -1 : 1,
  );
}

// Tudo em centavos (inteiros).
export type ResumoFinanceiro = {
  valorFechado: number;
  recebido: number; // soma das parcelas recebidas
  // Valor fechado − recebido (o compromisso é o contrato), nunca negativo.
  // Decisão de projeto (08/12/2026): quem recebeu mais que o valor fechado
  // fica com saldo 0 e o excedente vai para recebidoAMais. Assim, somando
  // várias obras (cliente e /financeiro), uma obra paga a mais não desconta
  // do que as outras ainda devem.
  saldoAReceber: number;
  recebidoAMais: number;
  somaParcelas: number;
  diferencaParcelas: number; // valor fechado − soma das parcelas (≠ 0 = aviso)
  vencidas: { quantidade: number; total: number };
  custoMaterial: number; // soma das compras COM valor
  comprasSemValor: number;
  totalCompras: number;
  // "Lucro sobre o material" = valor fechado − soma das compras. Sempre com
  // esse nome: não inclui mão de obra, instalação nem impostos.
  lucroMaterial: number;
};

export function resumoFinanceiro(dados: {
  valorFechado: string;
  parcelas: Pick<Parcela, "valor" | "vencimento" | "recebidaEm">[];
  compras: { valor: string | null }[];
  hoje: string;
}): ResumoFinanceiro {
  const valorFechado = centavosDeDecimal(dados.valorFechado);
  const somaParcelas = somarCentavos(dados.parcelas.map((p) => centavosDeDecimal(p.valor)));
  const recebido = somarCentavos(dados.parcelas.filter((p) => p.recebidaEm).map((p) => centavosDeDecimal(p.valor)));
  const vencidas = dados.parcelas.filter((p) => estadoDaParcela(p, dados.hoje) === "vencida");
  const comValor = dados.compras.flatMap((c) => (c.valor === null ? [] : [centavosDeDecimal(c.valor)]));
  const custoMaterial = somarCentavos(comValor);

  return {
    valorFechado,
    recebido,
    saldoAReceber: Math.max(0, valorFechado - recebido),
    recebidoAMais: Math.max(0, recebido - valorFechado),
    somaParcelas,
    diferencaParcelas: valorFechado - somaParcelas,
    vencidas: { quantidade: vencidas.length, total: somarCentavos(vencidas.map((p) => centavosDeDecimal(p.valor))) },
    custoMaterial,
    comprasSemValor: dados.compras.length - comValor.length,
    totalCompras: dados.compras.length,
    lucroMaterial: valorFechado - custoMaterial,
  };
}

const ZERO: ResumoFinanceiro = {
  valorFechado: 0,
  recebido: 0,
  saldoAReceber: 0,
  recebidoAMais: 0,
  somaParcelas: 0,
  diferencaParcelas: 0,
  vencidas: { quantidade: 0, total: 0 },
  custoMaterial: 0,
  comprasSemValor: 0,
  totalCompras: 0,
  lucroMaterial: 0,
};

// Soma os resumos de várias obras (o cliente e a página /financeiro).
export function somarResumos(resumos: ResumoFinanceiro[]): ResumoFinanceiro {
  return resumos.reduce(
    (total, r) => ({
      valorFechado: total.valorFechado + r.valorFechado,
      recebido: total.recebido + r.recebido,
      saldoAReceber: total.saldoAReceber + r.saldoAReceber,
      recebidoAMais: total.recebidoAMais + r.recebidoAMais,
      somaParcelas: total.somaParcelas + r.somaParcelas,
      diferencaParcelas: total.diferencaParcelas + r.diferencaParcelas,
      vencidas: {
        quantidade: total.vencidas.quantidade + r.vencidas.quantidade,
        total: total.vencidas.total + r.vencidas.total,
      },
      custoMaterial: total.custoMaterial + r.custoMaterial,
      comprasSemValor: total.comprasSemValor + r.comprasSemValor,
      totalCompras: total.totalCompras + r.totalCompras,
      lucroMaterial: total.lucroMaterial + r.lucroMaterial,
    }),
    ZERO,
  );
}

// Aviso (não bloqueia) quando a soma das parcelas não bate com o valor fechado.
export function textoDiferencaParcelas(diferenca: number, somaParcelas: number): string | null {
  if (diferenca === 0) return null;
  const soma = formatarCentavos(somaParcelas);
  return diferenca > 0
    ? `As parcelas somam ${soma}: faltam ${formatarCentavos(diferenca)} para o valor fechado.`
    : `As parcelas somam ${soma}: passam ${formatarCentavos(-diferenca)} do valor fechado.`;
}

// "3 compras sem valor": o lucro sobre o material está incompleto.
export function textoComprasSemValor(quantidade: number): string | null {
  if (quantidade === 0) return null;
  return quantidade === 1 ? "1 compra sem valor" : `${quantidade} compras sem valor`;
}
