// Regra da senha (CLAUDE.md, backlog da Etapa 1, item 3). Função PURA: a
// mesma regra vale no formulário (lista ao vivo do que falta) e no servidor
// (a action confere de novo, porque qualquer um pode chamá-la direto).
//
// A mesma regra também é configurada no painel do Supabase (Password
// requirements), que é a última barreira; esta aqui existe para a pessoa ver
// em português o que falta ANTES de enviar.

export const TAMANHO_MINIMO_SENHA = 12;
// O Supabase guarda a senha com bcrypt, que só considera os primeiros 72
// bytes. Acima disso, o Supabase recusa; avisamos antes, em português.
export const TAMANHO_MAXIMO_SENHA = 72;

export type RequisitoSenha = {
  id: "tamanho" | "maiuscula" | "minuscula" | "numero" | "simbolo";
  texto: string;
  atende: (senha: string) => boolean;
};

// \p{Lu} e \p{Ll} (Unicode) para "É" contar como maiúscula e "ç" como
// minúscula; "símbolo" é tudo que não é letra nem número (inclui espaço).
export const REQUISITOS_SENHA: RequisitoSenha[] = [
  { id: "tamanho", texto: `Pelo menos ${TAMANHO_MINIMO_SENHA} caracteres`, atende: (s) => [...s].length >= TAMANHO_MINIMO_SENHA },
  { id: "maiuscula", texto: "Uma letra maiúscula", atende: (s) => /\p{Lu}/u.test(s) },
  { id: "minuscula", texto: "Uma letra minúscula", atende: (s) => /\p{Ll}/u.test(s) },
  { id: "numero", texto: "Um número", atende: (s) => /\p{N}/u.test(s) },
  { id: "simbolo", texto: "Um símbolo (ex.: # ! @ ?)", atende: (s) => /[^\p{L}\p{N}]/u.test(s) },
];

export const ERRO_SENHA_FRACA = "A senha ainda não cumpre todos os requisitos.";
export const ERRO_SENHA_LONGA = `Use no máximo ${TAMANHO_MAXIMO_SENHA} caracteres.`;
export const ERRO_SENHAS_DIFERENTES = "As duas senhas não são iguais.";

export type ResultadoSenha =
  | { ok: true }
  | { ok: false; faltando: RequisitoSenha["id"][]; erro: string };

export function validarSenha(senha: string, confirmacao: string): ResultadoSenha {
  // Bytes (UTF-8), não caracteres: é o que o bcrypt conta.
  if (new TextEncoder().encode(senha).length > TAMANHO_MAXIMO_SENHA) {
    return { ok: false, faltando: [], erro: ERRO_SENHA_LONGA };
  }
  const faltando = REQUISITOS_SENHA.filter((r) => !r.atende(senha)).map((r) => r.id);
  if (faltando.length > 0) return { ok: false, faltando, erro: ERRO_SENHA_FRACA };
  if (senha !== confirmacao) return { ok: false, faltando: [], erro: ERRO_SENHAS_DIFERENTES };
  return { ok: true };
}
