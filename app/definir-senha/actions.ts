"use server";

import { redirect } from "next/navigation";
import { lerSessaoDoLink } from "@/lib/auth/sessao-link";
import { ERRO_LINK_VENCIDO, ERRO_GENERICO_SENHA, mensagemDoErroDeSenha } from "@/lib/auth/erros-login";
import { validarSenha } from "@/lib/auth/senha";
import { log } from "@/lib/log";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

export type EstadoDefinirSenha = { erro: string | null };

// Grava a senha nova de quem chegou pelo link do e-mail (convite ou
// recuperação). Confere TUDO de novo no servidor, porque qualquer um pode
// chamar a action direto, pulando a tela.
export async function definirSenha(
  _estadoAnterior: EstadoDefinirSenha,
  formData: FormData,
): Promise<EstadoDefinirSenha> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:definirSenha";

  const senha = formData.get("senha");
  const confirmacao = formData.get("confirmacao");
  if (typeof senha !== "string" || typeof confirmacao !== "string") {
    return { erro: ERRO_GENERICO_SENHA };
  }

  try {
    const supabase = await criarClienteServidor();
    // A mesma trava da página: só uma sessão aberta por link, há menos de
    // 1 hora. Sem isso, quem pegasse um computador com o sistema aberto
    // trocaria a senha sem saber a atual.
    const sessao = await lerSessaoDoLink();
    if (!sessao.pode) {
      log.warn("definir senha recusado: sessão não veio de um link recente", {
        requestId,
        rota,
        metodosLogin: sessao.metodos,
        duracaoMs: msDesde(inicio),
      });
      return { erro: ERRO_LINK_VENCIDO };
    }

    const validacao = validarSenha(senha, confirmacao);
    if (!validacao.ok) return { erro: validacao.erro };

    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      log.warn("definir senha recusado pelo Supabase", { requestId, rota, codigo: error.code, status: error.status, duracaoMs: msDesde(inicio) });
      return { erro: mensagemDoErroDeSenha(error) };
    }
  } catch (erro) {
    log.error("falha inesperada ao definir a senha", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GENERICO_SENHA };
  }

  log.info("senha definida", { requestId, rota, duracaoMs: msDesde(inicio) });
  // A pessoa já está logada (a sessão veio do link): vai direto ao Início.
  redirect("/");
}
