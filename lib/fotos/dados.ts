import { log } from "@/lib/log";
import { ehEtapa, type Etapa } from "@/lib/obras/etapas";
import { obterRequestId } from "@/lib/requisicao";
import { buscarTodasAsLinhas } from "@/lib/supabase/paginas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ordenarFotos, type FotoDaGaleria } from "./galeria";

// Leitura das fotos (Etapa 4). Só metadados vêm do banco; as imagens são
// abertas por links ASSINADOS do Storage, que vencem em 10 minutos e são
// gerados a cada requisição (nunca guardados no banco nem em cache).

export const BUCKET_FOTOS = "fotos-obras";
export const VALIDADE_LINK_SEGUNDOS = 10 * 60;

export type Foto = FotoDaGaleria & { caminho: string; caminhoMiniatura: string; largura: number; altura: number };

type LinhaFoto = {
  id: string;
  etapa: string;
  caminho: string;
  caminho_miniatura: string;
  largura: number;
  altura: number;
  registrada_em: string;
  criado_em: string;
  capa: boolean;
};

const COLUNAS = "id, etapa, caminho, caminho_miniatura, largura, altura, registrada_em, criado_em, capa";

export async function listarFotosDaObra(obraId: string): Promise<Foto[]> {
  const supabase = await criarClienteServidor();
  const { data, error } = await buscarTodasAsLinhas((de, ate) =>
    supabase
      .from("obras_fotos")
      .select(COLUNAS)
      .eq("obra_id", obraId)
      .order("id", { ascending: true })
      .range(de, ate)
      .overrideTypes<LinhaFoto[], { merge: false }>(),
  );
  if (error) {
    log.error("falha ao listar fotos", { requestId: await obterRequestId(), rota: "/obras/[id]", obraId, codigo: error.code });
    throw new Error("Não foi possível carregar as fotos.");
  }
  const fotos = (data ?? [])
    // A etapa tem CHECK no banco; o filtro só satisfaz o TypeScript.
    .filter((linha) => ehEtapa(linha.etapa))
    .map((linha) => ({
      id: linha.id,
      etapa: linha.etapa as Etapa,
      caminho: linha.caminho,
      caminhoMiniatura: linha.caminho_miniatura,
      largura: linha.largura,
      altura: linha.altura,
      registradaEm: linha.registrada_em,
      criadoEm: linha.criado_em,
      capa: linha.capa,
    }));
  return ordenarFotos(fotos);
}

// Caminho da miniatura da capa da obra (null = sem capa).
export async function miniaturaDaCapa(obraId: string): Promise<string | null> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase
    .from("obras_fotos")
    .select("caminho_miniatura")
    .eq("obra_id", obraId)
    .eq("capa", true)
    .maybeSingle();
  if (error) {
    // Sem a capa a ficha continua funcionando (com a imagem padrão).
    log.warn("falha ao ler a capa da obra", { requestId: await obterRequestId(), rota: "/obras/[id]", obraId, codigo: error.code });
    return null;
  }
  return data?.caminho_miniatura ?? null;
}

// Links assinados de vários arquivos numa chamada só. Devolve caminho → URL
// (um arquivo que falhar fica de fora, e a tela mostra o fundo bege).
export async function assinarCaminhos(caminhos: string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (caminhos.length === 0) return links;
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.storage.from(BUCKET_FOTOS).createSignedUrls(caminhos, VALIDADE_LINK_SEGUNDOS);
  if (error) {
    log.error("falha ao assinar links das fotos", { requestId: await obterRequestId(), rota: "/obras/[id]", codigo: error.name });
    return links;
  }
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) links.set(item.path, item.signedUrl);
  }
  return links;
}
