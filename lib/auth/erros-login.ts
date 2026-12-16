// Mensagens do login em português (Tarefa 6 da Sessão 1). Função PURA: recebe
// o erro do Supabase (código e status HTTP) e devolve o texto da tela.
//
// Regras:
// - o texto original do Supabase (em inglês) NUNCA vai para a tela;
// - a tela nunca revela se um e-mail tem conta: "e-mail não confirmado",
//   "usuário não encontrado" ou "usuário bloqueado" respondem igual a uma
//   senha errada;
// - qualquer erro que não conhecemos vira a mensagem genérica.

export const ERRO_CREDENCIAIS = "E-mail ou senha incorretos.";
export const ERRO_MUITAS_TENTATIVAS = "Muitas tentativas. Espere alguns minutos e tente de novo.";
export const ERRO_GENERICO = "Não foi possível entrar agora. Tente de novo em instantes.";

// Códigos do Supabase Auth que dizem respeito ao e-mail ou à senha.
const CODIGOS_DE_CREDENCIAIS = new Set([
  "invalid_credentials",
  "email_not_confirmed",
  "user_not_found",
  "user_banned",
  "validation_failed",
  "email_address_invalid",
]);

const CODIGOS_DE_LIMITE = new Set(["over_request_rate_limit", "over_email_send_rate_limit"]);

// Só os campos que importam; o "message" é ignorado de propósito.
type ErroDeLogin = { code?: string; status?: number; message?: string };

export function mensagemDoErroDeLogin(erro: ErroDeLogin): string {
  if (erro.status === 429 || (erro.code !== undefined && CODIGOS_DE_LIMITE.has(erro.code))) {
    return ERRO_MUITAS_TENTATIVAS;
  }
  if (erro.code !== undefined && CODIGOS_DE_CREDENCIAIS.has(erro.code)) return ERRO_CREDENCIAIS;
  return ERRO_GENERICO;
}

// Erros do updateUser (tela "Definir senha"), no mesmo padrão: pelo código,
// nunca o texto original.
export const ERRO_SENHA_VAZADA = "Esta senha é fraca ou apareceu em vazamentos conhecidos. Escolha outra.";
export const ERRO_SENHA_IGUAL = "Use uma senha diferente da anterior.";
export const ERRO_LINK_VENCIDO = "O link venceu. Peça um novo em “Esqueci minha senha”.";
export const ERRO_GENERICO_SENHA = "Não foi possível salvar a senha agora. Tente de novo em instantes.";

// weak_password: senha fora da regra do painel ou encontrada na base de
// senhas vazadas (proteção ligada na produção).
// session_not_found / session_expired / bad_jwt: a sessão do link acabou.
const CODIGOS_DE_SESSAO = new Set(["session_not_found", "session_expired", "bad_jwt", "refresh_token_not_found"]);

export function mensagemDoErroDeSenha(erro: ErroDeLogin): string {
  if (erro.status === 429 || (erro.code !== undefined && CODIGOS_DE_LIMITE.has(erro.code))) {
    return ERRO_MUITAS_TENTATIVAS;
  }
  if (erro.code === "weak_password") return ERRO_SENHA_VAZADA;
  if (erro.code === "same_password") return ERRO_SENHA_IGUAL;
  if (erro.code !== undefined && CODIGOS_DE_SESSAO.has(erro.code)) return ERRO_LINK_VENCIDO;
  return ERRO_GENERICO_SENHA;
}

// "Esqueci minha senha": a mesma resposta para qualquer e-mail (ver
// app/esqueci-senha/actions.ts).
export const MENSAGEM_LINK_ENVIADO =
  "Se o e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Confira também a caixa de spam.";
