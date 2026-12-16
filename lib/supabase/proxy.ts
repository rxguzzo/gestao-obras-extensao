import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { CABECALHO_REQUEST_ID } from "@/lib/requisicao";
import { lerConfigSupabase } from "./config";

// Cria a resposta "siga em frente" do proxy, levando o request ID nos
// cabeçalhos da REQUISIÇÃO. É assim que server actions, páginas e rotas de
// API conseguem ler o mesmo ID depois (via headers() ou request.headers).
export function seguirComRequestId(request: NextRequest, requestId: string) {
  const cabecalhos = new Headers(request.headers);
  cabecalhos.set(CABECALHO_REQUEST_ID, requestId);
  return NextResponse.next({ request: { headers: cabecalhos } });
}

// Renova a sessão do Supabase (se o token estiver perto de expirar, o
// Supabase devolve cookies novos) e informa se há alguém logado.
export async function atualizarSessao(request: NextRequest, requestId: string) {
  let resposta = seguirComRequestId(request, requestId);
  const { url, chave } = lerConfigSupabase();

  const supabase = createServerClient(url, chave, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesParaGravar, cabecalhosAntiCache) {
        // 1) Atualiza os cookies na requisição, para as páginas já verem a
        //    sessão nova nesta mesma requisição.
        cookiesParaGravar.forEach(({ name, value }) => request.cookies.set(name, value));
        // 2) Recria a resposta a partir da requisição atualizada.
        resposta = seguirComRequestId(request, requestId);
        // 3) Grava os cookies na resposta, para o navegador guardá-los.
        cookiesParaGravar.forEach(({ name, value, options }) =>
          resposta.cookies.set(name, value, options),
        );
        // 4) Cabeçalhos que impedem um CDN de guardar esta resposta e
        //    entregar a sessão de um usuário para outro.
        Object.entries(cabecalhosAntiCache).forEach(([nome, valor]) =>
          resposta.headers.set(nome, valor),
        );
      },
    },
  });

  // Importante: nada de código entre createServerClient e getClaims.
  // getClaims valida a assinatura do token (não confia cegamente no cookie).
  const { data } = await supabase.auth.getClaims();
  const estaLogado = Boolean(data?.claims);

  return { resposta, estaLogado };
}
