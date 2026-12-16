import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { lerConfigSupabase } from "./config";

// Cliente do Supabase para o SERVIDOR (Server Components, server actions e
// rotas de API). A sessão do usuário fica em cookies; por isso o cliente
// recebe funções para ler e gravar os cookies da requisição atual.
//
// Crie um cliente novo a cada requisição (não reaproveite entre usuários),
// senão a sessão de uma pessoa poderia vazar para outra.
export async function criarClienteServidor() {
  // Por que connection()? Toda chamada do supabase-js (getClaims, consultas
  // ao banco) confere a validade do token com Date.now(). Com o
  // partialPrefetching ligado, o Next.js faz uma pré-montagem da página (o
  // "App Shell") em que os cookies JÁ estão disponíveis, então ler cookies()
  // não interrompe essa pré-montagem, e o Date.now() rodaria lá dentro.
  // connection() diz ao Next.js: o que vem depois só roda numa requisição
  // real. Fica aqui, e não em cada página, para nenhum uso esquecer.
  // Em server actions ele resolve na hora (elas já são uma requisição real).
  await connection();
  // cookies() vem antes da configuração pelo mesmo motivo: no build, sem
  // requisição, a execução para aqui e a configuração nem chega a ser lida.
  const cookieStore = await cookies();
  const { url, chave } = lerConfigSupabase();

  return createServerClient(url, chave, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesParaGravar) {
        try {
          cookiesParaGravar.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Components não podem gravar cookies (só server actions e
          // rotas podem). Ignorar aqui é seguro porque o proxy.ts já renova
          // a sessão em toda requisição.
        }
      },
    },
  });
}
