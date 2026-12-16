import { NextResponse, type NextRequest } from "next/server";
import { deveRedirecionarParaInicio, deveRedirecionarParaLogin } from "@/lib/auth/rotas";
import { log } from "@/lib/log";
import { CABECALHO_REQUEST_ID, msDesde } from "@/lib/requisicao";
import { atualizarSessao, seguirComRequestId } from "@/lib/supabase/proxy";

// O proxy (antigo "middleware" até o Next.js 15) roda ANTES de cada
// requisição que bate no `matcher` lá embaixo. Aqui ele faz três coisas:
//   1. cria o request ID único da requisição;
//   2. renova a sessão do Supabase;
//   3. decide se precisa redirecionar (regras em lib/auth/rotas.ts).
//
// Atenção: o proxy é uma checagem "otimista", feita para redirecionar rápido.
// Ele não substitui a checagem de login nas páginas e no acesso aos dados
// (a página inicial confere o usuário de novo, e o RLS protege o banco).
export async function proxy(request: NextRequest) {
  const inicio = performance.now();
  // Sempre geramos um ID novo, em vez de aceitar um vindo do navegador:
  // assim ninguém consegue "forjar" IDs para bagunçar os logs.
  const requestId = crypto.randomUUID();
  const caminho = request.nextUrl.pathname;

  let resposta: NextResponse;
  let estaLogado = false;

  try {
    ({ resposta, estaLogado } = await atualizarSessao(request, requestId));
  } catch (erro) {
    // Ex.: .env.local sem as chaves. Tratamos como "não logado": as rotas
    // protegidas continuam bloqueadas e o erro fica registrado no log.
    log.error("falha ao verificar a sessão no proxy", { requestId, rota: caminho, erro });
    resposta = seguirComRequestId(request, requestId);
  }

  let destino: string | null = null;
  if (deveRedirecionarParaLogin(caminho, estaLogado)) destino = "/login";
  else if (deveRedirecionarParaInicio(caminho, estaLogado)) destino = "/";

  if (destino) {
    const redirecionamento = NextResponse.redirect(new URL(destino, request.url));
    // Copia cookies e cabeçalhos anti-cache da sessão renovada; sem isso,
    // a renovação do token se perderia no redirecionamento.
    resposta.cookies.getAll().forEach((cookie) => redirecionamento.cookies.set(cookie));
    resposta.headers.forEach((valor, nome) => {
      if (["cache-control", "expires", "pragma"].includes(nome)) {
        redirecionamento.headers.set(nome, valor);
      }
    });
    resposta = redirecionamento;
    log.info("redirecionado", { requestId, rota: caminho, status: 307, duracaoMs: msDesde(inicio) });
  }

  // Devolve o ID para quem fez a requisição: se algo der errado, basta
  // procurar esse ID nos logs.
  resposta.headers.set(CABECALHO_REQUEST_ID, requestId);
  return resposta;
}

export const config = {
  // Roda em tudo, MENOS arquivos estáticos e imagens (que não precisam de
  // sessão; bloqueá-los quebraria o CSS e o logo da tela de login).
  // manifest.webmanifest$ (PWA): só esse caminho exato, na raiz; o celular
  // lê o manifest antes de haver login. Os ícones (public/icones/*.png) já
  // passam pela regra das imagens. Teste em proxy.test.ts.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
