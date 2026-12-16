import { notFound } from "next/navigation";
import { obterUsuario } from "@/lib/auth/usuario";
import { ehConjunto, nomeDoArquivo } from "@/lib/exportar/conjuntos";
import { montarCsv } from "@/lib/exportar/csv";
import { lerPlanilha } from "@/lib/exportar/dados";
import { log } from "@/lib/log";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { msDesde, obterRequestId } from "@/lib/requisicao";

// Download de uma planilha: /exportar/clientes, /exportar/obras,
// /exportar/compras, /exportar/parcelas e /exportar/materiais (botões da
// página /exportar).
//
// Segurança:
// - o proxy já manda quem não está logado para /login; obterUsuario confere
//   de novo aqui (defesa em profundidade) e também redireciona;
// - os dados são lidos com a sessão da pessoa (RLS), nunca com a service_role;
// - o log registra só o conjunto, o número de linhas e o tempo, nunca dados
//   de clientes.
export async function GET(_request: Request, { params }: RouteContext<"/exportar/[conjunto]">) {
  const inicio = performance.now();
  const { conjunto } = await params;
  if (!ehConjunto(conjunto)) notFound();

  await obterUsuario();
  const requestId = await obterRequestId();
  const rota = `/exportar/${conjunto}`;

  try {
    const hoje = hojeEmSaoPaulo(new Date());
    const { colunas, linhas } = await lerPlanilha(conjunto, hoje);
    const csv = montarCsv(colunas, linhas);
    log.info("planilha exportada", { requestId, rota, conjunto, linhas: linhas.length, duracaoMs: msDesde(inicio) });
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        // attachment: o navegador baixa o arquivo em vez de mostrar na tela.
        "Content-Disposition": `attachment; filename="${nomeDoArquivo(conjunto, hoje)}"`,
        // Dados dos clientes: nenhum cache (nem do navegador, nem no caminho).
        "Cache-Control": "no-store",
      },
    });
  } catch (erro) {
    log.error("falha ao exportar planilha", { requestId, rota, conjunto, duracaoMs: msDesde(inicio), erro });
    return new Response("Não foi possível gerar a planilha agora. Tente de novo em instantes.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
