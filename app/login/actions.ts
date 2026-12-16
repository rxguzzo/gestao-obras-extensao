"use server";

import { redirect } from "next/navigation";
import { ERRO_CREDENCIAIS, ERRO_GENERICO, mensagemDoErroDeLogin } from "@/lib/auth/erros-login";
import { log } from "@/lib/log";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

// O que a action devolve para o formulário. O e-mail volta para o próprio
// campo não ficar vazio depois de um erro (é o que a pessoa acabou de digitar).
export type EstadoLogin = { erro: string | null; email: string };

// As mensagens ficam em lib/auth/erros-login.ts (em português, com teste).
// "E-mail ou senha incorretos." é genérica de propósito: não dizemos se o
// erro foi no e-mail ou na senha, para não ajudar quem tenta descobrir
// quais e-mails têm conta.

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function entrar(_estadoAnterior: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:entrar";

  // Validação no SERVIDOR: o formulário também valida, mas qualquer um pode
  // enviar dados direto para a action, pulando o navegador.
  const emailBruto = formData.get("email");
  const senha = formData.get("senha");
  const email = typeof emailBruto === "string" ? emailBruto.trim() : "";

  const dadosValidos =
    email.length > 0 &&
    email.length <= 254 &&
    FORMATO_EMAIL.test(email) &&
    typeof senha === "string" &&
    senha.length > 0 &&
    senha.length <= 200;

  if (!dadosValidos) {
    log.warn("login recusado: dados inválidos", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erro: ERRO_CREDENCIAIS, email };
  }

  try {
    const supabase = await criarClienteServidor();
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });

    if (error) {
      // Registramos só o código técnico do erro, nunca o e-mail ou a senha.
      log.warn("login recusado", { requestId, rota, codigo: error.code, status: error.status, duracaoMs: msDesde(inicio) });
      // Nunca o texto do Supabase (em inglês): a tradução vem do código.
      return { erro: mensagemDoErroDeLogin(error), email };
    }
  } catch (erro) {
    log.error("falha inesperada no login", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GENERICO, email };
  }

  log.info("login realizado", { requestId, rota, duracaoMs: msDesde(inicio) });
  // redirect() fica fora do try/catch: ele funciona "lançando" um aviso
  // especial para o Next.js, que o catch acima engoliria por engano.
  redirect("/");
}
