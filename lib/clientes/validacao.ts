import { ERRO_UMA_LINHA, temCaractereDeControle } from "../texto";
import { normalizarTelefone } from "./telefone";

// Validação do cadastro de cliente. Roda no SERVIDOR (dentro das actions),
// porque a validação do navegador pode ser pulada. Os mesmos limites estão
// repetidos como CHECK no banco (migration), como última barreira.

export const LIMITE_NOME = 120;
export const LIMITE_OBSERVACOES = 1000;

export type EntradaCliente = { nome: string; telefone: string; observacoes: string };
export type DadosCliente = { nome: string; telefone: string | null; observacoes: string | null };
export type ErrosCliente = Partial<Record<keyof EntradaCliente, string>>;

export type ResultadoValidacao = { ok: true; dados: DadosCliente } | { ok: false; erros: ErrosCliente };

export function validarCliente(entrada: EntradaCliente): ResultadoValidacao {
  const erros: ErrosCliente = {};

  const nome = entrada.nome.trim();
  if (nome === "") erros.nome = "Informe o nome do cliente.";
  else if (nome.length > LIMITE_NOME) erros.nome = `O nome pode ter no máximo ${LIMITE_NOME} caracteres.`;
  // Nome é campo de uma linha; observações (textarea) podem ter quebra de linha.
  else if (temCaractereDeControle(nome)) erros.nome = ERRO_UMA_LINHA;

  const telefone = normalizarTelefone(entrada.telefone);
  if (!telefone.ok) erros.telefone = "Telefone inválido. Use DDD + número.";

  const observacoes = entrada.observacoes.trim();
  if (observacoes.length > LIMITE_OBSERVACOES) {
    erros.observacoes = `As observações podem ter no máximo ${LIMITE_OBSERVACOES} caracteres.`;
  }

  // Juntamos todos os erros antes de responder, para a pessoa corrigir
  // tudo de uma vez em vez de descobrir um erro por envio.
  if (Object.keys(erros).length > 0 || !telefone.ok) return { ok: false, erros };

  return {
    ok: true,
    dados: { nome, telefone: telefone.digitos, observacoes: observacoes === "" ? null : observacoes },
  };
}
