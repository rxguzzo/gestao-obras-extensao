// Import relativo: o Vitest não conhece o atalho "@/".
import { ERRO_UMA_LINHA, temCaractereDeControle } from "../texto";

// Validação do cadastro/edição de material. Roda no SERVIDOR (nas actions).
// Os mesmos limites estão repetidos como CHECK no banco (migration).
// A regra "nome único sem diferenciar maiúsculas" fica só no banco (índice
// único): é ele que sabe quais nomes já existem.

export const LIMITE_NOME_MATERIAL = 60;
export const PRAZO_MAXIMO = 365;

export type EntradaMaterial = { nome: string; prazo: string };
export type DadosMaterial = { nome: string; prazo_dias: number };
export type ErrosMaterial = Partial<Record<keyof EntradaMaterial, string>>;
export type ResultadoValidacaoMaterial =
  | { ok: true; dados: DadosMaterial }
  | { ok: false; erros: ErrosMaterial };

export function validarMaterial(entrada: EntradaMaterial): ResultadoValidacaoMaterial {
  const erros: ErrosMaterial = {};

  const nome = entrada.nome.trim();
  if (nome === "") erros.nome = "Informe o nome do material.";
  else if (nome.length > LIMITE_NOME_MATERIAL) {
    erros.nome = `O nome pode ter no máximo ${LIMITE_NOME_MATERIAL} caracteres.`;
  } else if (temCaractereDeControle(nome)) {
    erros.nome = ERRO_UMA_LINHA;
  }

  // Só dígitos: assim "2,5", "-1" e "1e2" são recusados. (Number() aceitaria
  // "1e2" como 100, e parseInt() aceitaria "2,5" como 2.)
  const prazoTexto = entrada.prazo.trim();
  let prazoDias: number | null = null;
  if (prazoTexto === "") erros.prazo = "Informe o prazo em dias.";
  else if (!/^\d+$/.test(prazoTexto) || Number(prazoTexto) > PRAZO_MAXIMO) {
    erros.prazo = `Use um número inteiro de dias, de 0 a ${PRAZO_MAXIMO}.`;
  } else {
    prazoDias = Number(prazoTexto);
  }

  if (Object.keys(erros).length > 0 || prazoDias === null) return { ok: false, erros };
  return { ok: true, dados: { nome, prazo_dias: prazoDias } };
}
