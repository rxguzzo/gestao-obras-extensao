import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// Leitura de clientes no banco. As páginas chamam estas funções em vez de
// montar consultas por conta própria: assim as colunas e a ordenação ficam
// num lugar só. Quem protege os dados é o RLS: sem login, o banco não
// devolve nenhuma linha.

// Escrito à mão, espelhando a migration supabase/migrations/..._criar_clientes.sql.
export type Cliente = {
  id: string;
  nome: string;
  telefone: string | null;
  observacoes: string | null;
  criado_em: string;
};

export async function listarClientes(): Promise<Pick<Cliente, "id" | "nome" | "telefone">[]> {
  const supabase = await criarClienteServidor();
  // Em páginas de 1.000 (limite do Supabase); "id" desempata nomes iguais
  // para a ordem ser a mesma em todas as páginas.
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("clientes")
      .select("id, nome, telefone")
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(de, ate),
  );

  if (error) {
    // Só o código técnico do erro; nunca dados de clientes.
    log.error("falha ao listar clientes", { requestId: await obterRequestId(), rota: "/clientes", codigo: error.code });
    throw new Error("Não foi possível carregar os clientes.");
  }
  return data;
}

export async function buscarCliente(id: string): Promise<Cliente | null> {
  if (!ehUuid(id)) return null;

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("clientes")
    .select("id, nome, telefone, observacoes, criado_em")
    .eq("id", id)
    // maybeSingle: devolve null (em vez de erro) quando não encontra.
    .maybeSingle();

  if (error) {
    log.error("falha ao buscar cliente", {
      requestId: await obterRequestId(),
      rota: "/clientes/[id]/editar",
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar o cliente.");
  }
  return data;
}
