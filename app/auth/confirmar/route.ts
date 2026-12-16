import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import {
  DESTINO_DEFINIR_SENHA,
  DESTINO_LINK_INVALIDO,
  lerParametrosConfirmacao,
} from "@/lib/auth/confirmacao";
import { log } from "@/lib/log";
import { CABECALHO_REQUEST_ID, msDesde } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

// Rota do link que chega por e-mail (convite e "esqueci minha senha").
//
// O template do e-mail (configurado no painel do Supabase) aponta para cá:
//   <Site URL>/auth/confirmar?token_hash=...&type=invite   (ou recovery)
// Aqui o SERVIDOR troca o token por uma sessão (verifyOtp grava os cookies)
// e manda para a tela "Definir senha".
//
// Por que token_hash e não o ?code= (PKCE)? O ?code= só funciona no mesmo
// navegador que pediu o link. Um convite aberto no celular, ou um "esqueci a
// senha" pedido no computador e aberto no celular, falharia.
//
// Os destinos são FIXOS (lib/auth/confirmacao.ts): nenhum parâmetro da URL
// escolhe para onde ir, o que evita redirecionamento aberto.
export async function GET(request: NextRequest) {
  const inicio = performance.now();
  const requestId = request.headers.get(CABECALHO_REQUEST_ID) ?? "sem-request-id";
  const rota = "GET /auth/confirmar";

  const parametros = lerParametrosConfirmacao(request.nextUrl.searchParams);
  let destino = DESTINO_LINK_INVALIDO;

  if (!parametros) {
    // Nunca registrar o token: com ele, alguém dos logs entraria na conta.
    log.warn("link de confirmação inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
  } else {
    try {
      const supabase = await criarClienteServidor();
      const { error } = await supabase.auth.verifyOtp({ token_hash: parametros.tokenHash, type: parametros.tipo });
      if (error) {
        // Vencido ou já usado (cada link vale uma vez só): otp_expired etc.
        log.warn("link de confirmação recusado", {
          requestId,
          rota,
          tipoLink: parametros.tipo,
          codigo: error.code,
          status: error.status,
          duracaoMs: msDesde(inicio),
        });
      } else {
        destino = DESTINO_DEFINIR_SENHA;
        log.info("link de confirmação aceito", { requestId, rota, tipoLink: parametros.tipo, duracaoMs: msDesde(inicio) });
      }
    } catch (erro) {
      log.error("falha inesperada ao confirmar o link", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    }
  }

  // redirect() fica fora do try/catch: ele funciona "lançando" um aviso
  // especial para o Next.js, que o catch engoliria. Os cookies da sessão
  // gravados pelo verifyOtp vão junto na resposta do redirecionamento.
  redirect(destino);
}
