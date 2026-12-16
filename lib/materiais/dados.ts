import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// Leitura de materiais no banco. Quem protege os dados é o RLS: sem login,
// o banco não devolve nenhuma linha.

// Escrito à mão, espelhando a migration ..._criar_materiais.sql.
export type Material = {
  id: string;
  nome: string;
  prazo_dias: number;
};

export async function listarMateriais(): Promise<Material[]> {
  const supabase = await criarClienteServidor();
  // Em páginas de 1.000 (limite do Supabase; ver lib/supabase/paginas.ts).
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("materiais")
      .select("id, nome, prazo_dias")
      .order("nome", { ascending: true })
      .order("id", { ascending: true })
      .range(de, ate)
      .overrideTypes<Material[], { merge: false }>(),
  );

  if (error) {
    log.error("falha ao listar materiais", { requestId: await obterRequestId(), rota: "/materiais", codigo: error.code });
    throw new Error("Não foi possível carregar os materiais.");
  }
  return data;
}

export async function buscarMaterial(id: string): Promise<Material | null> {
  if (!ehUuid(id)) return null;

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("materiais")
    .select("id, nome, prazo_dias")
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<Material, { merge: false }>();

  if (error) {
    log.error("falha ao buscar material", {
      requestId: await obterRequestId(),
      rota: "/materiais/[id]/editar",
      materialId: id,
      codigo: error.code,
    });
    throw new Error("Não foi possível carregar o material.");
  }
  return data;
}
