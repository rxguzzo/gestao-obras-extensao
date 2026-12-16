"use server";

import { ERRO_MUITAS_TENTATIVAS } from "@/lib/auth/erros-login";
import { log } from "@/lib/log";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

// A resposta é SEMPRE a mesma (MENSAGEM_LINK_ENVIADO, em lib/auth/erros-login.ts)
// para e-mail cadastrado, não cadastrado ou com erro: a tela nunca revela se
// uma conta existe (senão daria para "testar" e-mails).

export type EstadoEsqueciSenha = { enviado: boolean; erro: string | null; email: string };

const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function pedirLinkDeSenha(
  _estadoAnterior: EstadoEsqueciSenha,
  formData: FormData,
): Promise<EstadoEsqueciSenha> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:pedirLinkDeSenha";

  const emailBruto = formData.get("email");
  const email = typeof emailBruto === "string" ? emailBruto.trim() : "";

  if (email.length === 0 || email.length > 254 || !FORMATO_EMAIL.test(email)) {
    return { enviado: false, erro: "Digite um e-mail válido, como nome@exemplo.com.", email };
  }

  try {
    const supabase = await criarClienteServidor();
    // Sem redirectTo, de propósito: o link do e-mail é montado pelo template
    // com a Site URL do projeto ({{ .SiteURL }}/auth/confirmar?...). Assim o
    // destino nunca depende de um cabeçalho da requisição (Host), que quem
    // chama poderia forjar.
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      // Só o código técnico, nunca o e-mail.
      log.warn("pedido de link de senha recusado", { requestId, rota, codigo: error.code, status: error.status, duracaoMs: msDesde(inicio) });
      // O limite de envios vale para todo mundo (não diz nada sobre a conta),
      // então pode ser mostrado. Qualquer outro erro some na mensagem neutra.
      if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
        return { enviado: false, erro: ERRO_MUITAS_TENTATIVAS, email };
      }
    } else {
      log.info("pedido de link de senha", { requestId, rota, duracaoMs: msDesde(inicio) });
    }
  } catch (erro) {
    log.error("falha inesperada ao pedir link de senha", { requestId, rota, duracaoMs: msDesde(inicio), erro });
  }

  return { enviado: true, erro: null, email: "" };
}
