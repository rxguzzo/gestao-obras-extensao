import { log } from "@/lib/log";
import { CABECALHO_REQUEST_ID, msDesde } from "@/lib/requisicao";

// Health check PÚBLICO e MÍNIMO (regras na seção Segurança do CLAUDE.md).
// Serve para um monitor (ou você) saber, sem login, se o app e o banco estão de pé.
// A resposta nunca traz mensagens de erro, URLs ou variáveis de ambiente:
// os detalhes vão só para o log, junto com o request ID.

const LIMITE_MS = 3000; // se o Supabase não responder em 3s, consideramos "down"

type ResultadoBanco = { banco: "up" | "down"; bancoMs: number };

// Como checamos o banco sem ler tabelas: chamamos o endpoint de saúde do
// serviço de autenticação do próprio Supabase (/auth/v1/health). Ele não
// toca em dados de usuários nem depende de RLS. Limitação: confirma que o
// Supabase está de pé, mas não executa um SQL de verdade no Postgres.
async function checarBanco(requestId: string): Promise<ResultadoBanco> {
  const inicio = performance.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !chave) {
    log.error("health: configuração do Supabase ausente", { requestId, rota: "/api/health" });
    return { banco: "down", bancoMs: msDesde(inicio) };
  }

  try {
    const resposta = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: chave },
      signal: AbortSignal.timeout(LIMITE_MS),
      cache: "no-store",
    });
    if (!resposta.ok) {
      log.warn("health: Supabase respondeu com erro", {
        requestId,
        rota: "/api/health",
        status: resposta.status,
        duracaoMs: msDesde(inicio),
      });
      return { banco: "down", bancoMs: msDesde(inicio) };
    }
    return { banco: "up", bancoMs: msDesde(inicio) };
  } catch (erro) {
    // Cai aqui em falha de rede ou quando estoura o limite de 3s.
    log.error("health: falha ao contatar o Supabase", {
      requestId,
      rota: "/api/health",
      duracaoMs: msDesde(inicio),
      erro,
    });
    return { banco: "down", bancoMs: msDesde(inicio) };
  }
}

export async function GET(request: Request) {
  const inicio = performance.now();
  // Ler request.headers também faz o Next.js rodar esta rota a cada
  // requisição, em vez de gerar uma resposta fixa no build.
  const requestId = request.headers.get(CABECALHO_REQUEST_ID) ?? "sem-request-id";

  const { banco, bancoMs } = await checarBanco(requestId);
  const ok = banco === "up";
  const status = ok ? 200 : 503;

  // Versão curta do deploy: a Vercel preenche VERCEL_GIT_COMMIT_SHA.
  // Rodando local, a variável não existe e a versão vai como null.
  const versao = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null;

  log.info("health check", { requestId, rota: "/api/health", status, duracaoMs: msDesde(inicio) });

  return Response.json(
    { status: ok ? "ok" : "degraded", banco, bancoMs, versao },
    // no-store: ninguém (navegador ou CDN) guarda esta resposta; cada
    // consulta mostra o estado de agora.
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
