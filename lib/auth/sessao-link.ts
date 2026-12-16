import { criarClienteServidor } from "@/lib/supabase/server";
import { podeDefinirSenha } from "./confirmacao";

// Lê a sessão atual e diz se ela veio de um link do e-mail recente (a regra
// está em podeDefinirSenha, lib/auth/confirmacao.ts). Usada pela página
// /definir-senha E pela action que grava a senha: as duas conferem.
//
// O "amr" (Authentication Methods References) vem do token JÁ VALIDADO pelo
// getClaims (assinado pelo Supabase): o navegador não consegue forjá-lo.
export async function lerSessaoDoLink(): Promise<{ pode: boolean; email: string | null; metodos: string[] }> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const amr: unknown = claims?.amr;
  const metodos = Array.isArray(amr)
    ? amr.map((a) => (typeof a === "string" ? a : String((a as { method?: unknown })?.method ?? "?")))
    : [];
  return {
    pode: podeDefinirSenha(amr, Math.floor(Date.now() / 1000)),
    email: typeof claims?.email === "string" ? claims.email : null,
    metodos,
  };
}
