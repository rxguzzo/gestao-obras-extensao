// Dinheiro do financeiro (Etapa 5), sempre em CENTAVOS INTEIROS.
//
// Por quê: float não guarda centavos com exatidão (0.1 + 0.2 dá
// 0.30000000000000004), e um centavo a mais ou a menos no saldo de uma obra
// é erro de verdade. O banco guarda numeric(12,2) e o app lê como texto
// ("12500.50"); aqui o texto vira um inteiro de centavos (1250050) só
// reorganizando dígitos, sem parseFloat. Somas e diferenças de inteiros são
// exatas (o teto de numeric(12,2), ~10^12 centavos, cabe com folga no
// Number, que é exato até ~9·10^15).

import { converterValor, formatarValor } from "../obras/valor";

const DECIMAL = /^(\d+)(?:\.(\d{1,2}))?$/;

// "12500.5" → 1250050. Recusa qualquer outra coisa (vírgula, sinal, letras):
// o que vem do banco é sempre um numeric não negativo.
export function centavosDeDecimal(decimal: string): number {
  const partes = DECIMAL.exec(decimal);
  if (!partes) throw new Error("Valor em formato inesperado.");
  const [, inteiro, centavos = ""] = partes;
  return Number(inteiro) * 100 + Number(centavos.padEnd(2, "0"));
}

// O valor "visto" que volta de um campo oculto é um decimal como o banco
// devolve ("14200.00")? Usado nas travas otimistas (parcela e compra).
export function ehDecimalDoBanco(texto: string): boolean {
  return DECIMAL.test(texto);
}

// 1250050 → "12500.50" (para gravar no banco ou formatar). Aceita negativo
// (lucro e diferenças podem ser negativos), nunca um número quebrado.
export function decimalDeCentavos(centavos: number): string {
  if (!Number.isSafeInteger(centavos)) throw new Error("Centavos precisam ser um número inteiro.");
  const sinal = centavos < 0 ? "-" : "";
  const absoluto = Math.abs(centavos);
  const reais = Math.floor(absoluto / 100);
  const resto = String(absoluto % 100).padStart(2, "0");
  return `${sinal}${reais}.${resto}`;
}

export function somarCentavos(valores: number[]): number {
  return valores.reduce((total, valor) => total + valor, 0);
}

// 1250050 → "R$ 12.500,50"; negativo → "-R$ 4.950,00".
export function formatarCentavos(centavos: number): string {
  const texto = formatarValor(decimalDeCentavos(Math.abs(centavos)));
  return centavos < 0 ? `-${texto}` : texto;
}

export type ValorLido = { ok: true; decimal: string; centavos: number } | { ok: false; erro: string };

// Campo de valor de um formulário (parcela ou compra): o mesmo padrão
// brasileiro do valor fechado ("12.500,50"), e precisa ser maior que zero.
export function lerValorEmReais(texto: string, mensagemVazio: string): ValorLido {
  const lido = converterValor(texto, mensagemVazio);
  if (!lido.ok) return lido;
  const centavos = centavosDeDecimal(lido.decimal);
  if (centavos === 0) return { ok: false, erro: "O valor precisa ser maior que zero." };
  return { ok: true, decimal: lido.decimal, centavos };
}
