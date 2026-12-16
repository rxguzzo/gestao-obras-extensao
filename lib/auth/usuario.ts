import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { nomeParaExibir } from "./saudacao";

// Lê o usuário logado (e-mail e nome para exibição) a partir da sessão do Supabase.
//
// Por que conferir de novo, se o proxy já redireciona quem não está logado?
// Porque o proxy é só a primeira barreira. Cada página que mostra dados do
// usuário confere a sessão por conta própria ("defesa em profundidade").
//
// cache() (do React) faz várias chamadas na MESMA requisição reaproveitarem
// o primeiro resultado, em vez de consultar a sessão várias vezes.
//
// O connection() que estava aqui foi para dentro de criarClienteServidor,
// para proteger também as consultas ao banco (ver comentário lá).
export type UsuarioLogado = {
  email: string;
  // Só para exibição: vem do user_metadata, que o próprio usuário pode
  // alterar. Nunca usar para decidir permissão (ver lib/auth/saudacao.ts).
  nome: string | null;
};

export const obterUsuario = cache(async (): Promise<UsuarioLogado> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims?.email;

  if (typeof email !== "string") {
    redirect("/login");
  }
  return { email, nome: nomeParaExibir(data?.claims?.user_metadata) };
});
