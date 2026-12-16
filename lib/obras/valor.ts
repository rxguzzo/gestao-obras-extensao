// Valor fechado da obra. Regra (ver "Regras de negócio" no CLAUDE.md):
// padrão brasileiro, vírgula para centavos e ponto para milhar.
//
// Por que tudo com texto e nada de parseFloat? Números com vírgula (float)
// não guardam centavos com exatidão: 0.1 + 0.2 dá 0.30000000000000004.
// Aqui só reorganizamos dígitos e entregamos ao banco um texto como
// "12500.00", que o Postgres guarda exato no tipo numeric(12,2).

export type ResultadoValor = { ok: true; decimal: string } | { ok: false; erro: string };

const ERRO_FORMATO = "Valor inválido. Use números, como 12.500,00.";
// numeric(12,2) = 12 dígitos no total, 2 depois da vírgula → até 10 antes.
const MAX_DIGITOS_INTEIROS = 10;

// "vazio": a mensagem do campo vazio (o mesmo formato serve para o valor
// fechado, o da parcela e o da compra; ver lib/financeiro/dinheiro.ts).
export function converterValor(texto: string, vazio = "Informe o valor fechado."): ResultadoValor {
  const valor = texto.trim();
  if (valor === "") return { ok: false, erro: vazio };
  if (valor.startsWith("-")) return { ok: false, erro: "O valor não pode ser negativo." };
  // Só dígitos, pontos e vírgulas (sem "R$", letras ou espaços no meio).
  if (!/^[\d.,]+$/.test(valor)) return { ok: false, erro: ERRO_FORMATO };

  const partes = valor.split(",");
  if (partes.length > 2) return { ok: false, erro: ERRO_FORMATO };
  const [parteInteira, centavos] = partes;

  if (centavos !== undefined) {
    if (!/^\d+$/.test(centavos)) return { ok: false, erro: ERRO_FORMATO };
    if (centavos.length > 2) return { ok: false, erro: "Use no máximo 2 casas decimais." };
  }

  let inteiro: string;
  if (/^\d+$/.test(parteInteira)) {
    inteiro = parteInteira;
  } else if (/^\d{1,3}(\.\d{3})+$/.test(parteInteira)) {
    // Pontos de milhar só em grupos de 3: "1.000.000" sim, "1.00.000" não.
    inteiro = parteInteira.replaceAll(".", "");
  } else if (centavos === undefined && /^\d+\.\d{1,2}$/.test(parteInteira)) {
    // "12.5" parece centavos escritos com ponto (padrão americano).
    return { ok: false, erro: "Valor inválido. Use vírgula para os centavos." };
  } else {
    return { ok: false, erro: ERRO_FORMATO };
  }

  // Tira zeros à esquerda ("007" → "7"), mas mantém um zero sozinho ("0").
  inteiro = inteiro.replace(/^0+(?=\d)/, "");
  if (inteiro.length > MAX_DIGITOS_INTEIROS) {
    return { ok: false, erro: "O valor máximo é R$ 9.999.999.999,99." };
  }

  return { ok: true, decimal: `${inteiro}.${(centavos ?? "").padEnd(2, "0")}` };
}

// "12500.5" → "12.500,50". O banco devolve o numeric como texto
// (a consulta pede valor_fechado::text), então também aqui não há float.
export function valorParaCampo(decimal: string): string {
  const [inteiro, centavos = ""] = decimal.split(".");
  // A expressão coloca um ponto antes de cada grupo de 3 dígitos contados
  // a partir da direita: "1234567" → "1.234.567".
  const comMilhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${comMilhar},${centavos.padEnd(2, "0").slice(0, 2)}`;
}

export function formatarValor(decimal: string): string {
  return `R$ ${valorParaCampo(decimal)}`;
}
