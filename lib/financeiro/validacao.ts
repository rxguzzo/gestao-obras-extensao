// Validação das parcelas no servidor (os formulários são só a primeira
// barreira). Mesmo padrão das outras validações: erro por campo.

import { dataNoPeriodo, ERRO_PERIODO, validarData } from "../obras/datas";
import { lerValorEmReais } from "./dinheiro";

export type ErrosParcela = Partial<Record<"valor" | "vencimento", string>>;
export type ResultadoParcela =
  | { ok: true; dados: { valor: string; vencimento: string } }
  | { ok: false; erros: ErrosParcela };

// O vencimento pode estar no passado: uma parcela pode ser lançada depois.
export function validarParcela(entrada: { valor: string; vencimento: string }): ResultadoParcela {
  const erros: ErrosParcela = {};

  const valor = lerValorEmReais(entrada.valor, "Informe o valor da parcela.");
  if (!valor.ok) erros.valor = valor.erro;

  const vencimento = entrada.vencimento.trim();
  if (vencimento === "") erros.vencimento = "Informe o vencimento.";
  else if (!validarData(vencimento)) erros.vencimento = "Data inválida.";
  else if (!dataNoPeriodo(vencimento)) erros.vencimento = ERRO_PERIODO;

  if (!valor.ok || Object.keys(erros).length > 0) return { ok: false, erros };
  return { ok: true, dados: { valor: valor.decimal, vencimento } };
}

// Recebimento: não no futuro, com o "hoje" de São Paulo (só o servidor
// confere: um CHECK do banco não pode depender de "hoje").
export function validarRecebimento(data: string, hoje: string): string | null {
  if (!validarData(data)) return "Informe uma data válida.";
  if (!dataNoPeriodo(data)) return ERRO_PERIODO;
  if (data > hoje) return "O recebimento não pode ser no futuro.";
  return null;
}
