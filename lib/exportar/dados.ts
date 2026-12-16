import { listarComprasPorObra } from "@/lib/compras/dados";
import { listarParcelasPorObra } from "@/lib/financeiro/dados";
import { log } from "@/lib/log";
import { listarMateriais } from "@/lib/materiais/dados";
import { listarObras } from "@/lib/obras/dados";
import { dataLocalDeTimestamp } from "@/lib/obras/datas";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import {
  planilhaClientes,
  planilhaCompras,
  planilhaMateriais,
  planilhaObras,
  planilhaParcelas,
  type ClienteExportado,
  type Conjunto,
  type Planilha,
} from "./conjuntos";

// Leitura dos dados de cada planilha. Sempre com a sessão de quem está
// logado (criarClienteServidor usa a chave pública + os cookies): quem
// protege os dados é o RLS, como em qualquer tela. Nunca a service_role.
// Todas as listas vêm inteiras, em páginas de 1.000 (lib/supabase/paginas.ts).

export async function lerPlanilha(conjunto: Conjunto, hoje: string): Promise<Planilha> {
  switch (conjunto) {
    case "clientes":
      return planilhaClientes(await listarClientesCompletos());
    case "materiais":
      return planilhaMateriais(
        (await listarMateriais()).map((m) => ({ nome: m.nome, prazoDias: m.prazo_dias })),
      );
    case "obras":
    case "compras": {
      // Todas as obras (também as concluídas) e as compras delas, numa ida
      // por lote de obras (listarComprasPorObra), sem uma consulta por obra.
      const { emAndamento, concluidas } = await listarObras();
      const obras = [...emAndamento, ...concluidas];
      const comprasPorObra = await listarComprasPorObra(obras);
      return conjunto === "obras"
        ? planilhaObras(obras, comprasPorObra, hoje)
        : planilhaCompras(obras, comprasPorObra, hoje);
    }
    case "parcelas": {
      // Todas as obras (também as concluídas) e as parcelas delas, em lote.
      const { emAndamento, concluidas } = await listarObras();
      const obras = [...emAndamento, ...concluidas];
      const parcelasPorObra = await listarParcelasPorObra(
        obras.map((obra) => obra.id),
        "/exportar/parcelas",
      );
      return planilhaParcelas(obras, parcelasPorObra, hoje);
    }
  }
}

// A lista da tela /clientes não traz as observações nem a data do cadastro;
// a planilha traz tudo.
async function listarClientesCompletos(): Promise<ClienteExportado[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("clientes")
      .select("nome, telefone, observacoes, criado_em")
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(de, ate),
  );
  if (error) {
    log.error("falha ao listar clientes para exportar", {
      requestId: await obterRequestId(),
      rota: "/exportar/clientes",
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar os clientes.");
  }
  return data.map((c) => ({
    nome: c.nome,
    telefone: c.telefone,
    observacoes: c.observacoes,
    cadastradoEm: dataLocalDeTimestamp(c.criado_em),
  }));
}
