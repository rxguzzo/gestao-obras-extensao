"use server";

import { redirect } from "next/navigation";
import { log } from "@/lib/log";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

// Action do botão "Sair": encerra a sessão no Supabase e apaga os cookies.
export async function sair() {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:sair";

  try {
    const supabase = await criarClienteServidor();
    const { error } = await supabase.auth.signOut();
    if (error) {
      log.error("falha ao sair", { requestId, rota, codigo: error.code, duracaoMs: msDesde(inicio), erro: error });
    } else {
      log.info("logout realizado", { requestId, rota, duracaoMs: msDesde(inicio) });
    }
  } catch (erro) {
    log.error("falha inesperada ao sair", { requestId, rota, duracaoMs: msDesde(inicio), erro });
  }

  // Fora do try/catch pelo mesmo motivo do login: redirect() "lança" um aviso para o Next.js.
  redirect("/login");
}
