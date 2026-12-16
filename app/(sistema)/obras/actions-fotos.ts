"use server";

// Ações das fotos de uma obra (Etapa 4): definir como capa, mudar a etapa e
// excluir. O envio é uma rota à parte (app/api/obras/[id]/fotos), por causa
// do progresso e do tamanho do arquivo.
//
// Obra concluída: as fotos continuam editáveis (decisão de projeto,
// 15/12/2026), como as parcelas.
//
// Depois de cada ação, a pessoa volta para a aba Fotos no mesmo filtro e na
// mesma página. O filtro e a página vêm do formulário e são relidos pelas
// mesmas funções da URL (lerFiltroDeEtapa e lerPagina): só aceitam uma
// etapa válida e um número, então não dá para redirecionar para outro lugar.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BUCKET_FOTOS } from "@/lib/fotos/dados";
import { hrefDaGaleria, lerFiltroDeEtapa, lerPagina } from "@/lib/fotos/galeria";
import { log } from "@/lib/log";
import { ehEtapa } from "@/lib/obras/etapas";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

export type EstadoFoto = { erro: string | null };

const ERRO_NAO_ENCONTRADA = "Foto não encontrada. Recarregue a página.";
const ERRO_ALTERADA = "Esta foto foi alterada por outra pessoa. Recarregue a página.";
const ERRO_GRAVAR = "Não foi possível salvar. Tente de novo em instantes.";

function lerTexto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}

function concluir(obraId: string, formData: FormData): never {
  revalidatePath(`/obras/${obraId}`);
  const etapa = lerFiltroDeEtapa(lerTexto(formData, "filtroEtapa"));
  const pagina = lerPagina(lerTexto(formData, "pagina"));
  redirect(hrefDaGaleria(obraId, etapa, pagina, "fotos", { fotos: "1" }));
}

function idsValidos(obraId: string, fotoId: string) {
  return ehUuid(obraId) && ehUuid(fotoId);
}

// --- Definir como capa ---------------------------------------------------------
// A troca é feita pela função definir_capa_da_foto no Postgres: tira a capa
// antiga e marca a nova numa transação só (security invoker: vale o RLS).
export async function definirCapa(obraId: string, fotoId: string, _estado: EstadoFoto, formData: FormData): Promise<EstadoFoto> {
  const inicio = performance.now();
  const contexto = { requestId: await obterRequestId(), rota: "action:definirCapa", obraId, fotoId };
  if (!(idsValidos(obraId, fotoId))) return { erro: ERRO_NAO_ENCONTRADA };
  try {
    const supabase = await criarClienteServidor();
    // A foto precisa ser DESTA obra (o id da obra vem da URL da página).
    const { data: foto } = await supabase.from("obras_fotos").select("id").eq("id", fotoId).eq("obra_id", obraId).maybeSingle();
    if (!foto) return { erro: ERRO_NAO_ENCONTRADA };
    const { data, error } = await supabase.rpc("definir_capa_da_foto", { p_foto: fotoId });
    if (error) {
      log.error("falha ao definir a capa", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data !== true) return { erro: ERRO_NAO_ENCONTRADA };
    log.info("capa definida", { ...contexto, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao definir a capa", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }
  concluir(obraId, formData);
}

// --- Mudar etapa -----------------------------------------------------------------
// Trava otimista pela etapa que a pessoa VIU (como nas compras e parcelas).
export async function mudarEtapaDaFoto(obraId: string, fotoId: string, _estado: EstadoFoto, formData: FormData): Promise<EstadoFoto> {
  const inicio = performance.now();
  const contexto = { requestId: await obterRequestId(), rota: "action:mudarEtapaDaFoto", obraId, fotoId };
  if (!(idsValidos(obraId, fotoId))) return { erro: ERRO_NAO_ENCONTRADA };
  const etapa = lerTexto(formData, "etapa");
  const etapaVista = lerTexto(formData, "etapaVista");
  if (!ehEtapa(etapa) || !ehEtapa(etapaVista)) return { erro: "Escolha uma etapa." };
  if (etapa === etapaVista) concluir(obraId, formData);

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("obras_fotos")
      .update({ etapa })
      .eq("id", fotoId)
      .eq("obra_id", obraId)
      .eq("etapa", etapaVista)
      .select("id");
    if (error) {
      log.error("falha ao mudar a etapa da foto", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data.length === 0) {
      const { data: existe } = await supabase.from("obras_fotos").select("id").eq("id", fotoId).eq("obra_id", obraId).maybeSingle();
      log.warn("etapa da foto não alterada", { ...contexto, duracaoMs: msDesde(inicio) });
      return { erro: existe ? ERRO_ALTERADA : ERRO_NAO_ENCONTRADA };
    }
    log.info("etapa da foto alterada", { ...contexto, etapaAnterior: etapaVista, etapaNova: etapa, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao mudar a etapa da foto", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }
  concluir(obraId, formData);
}

// --- Excluir ---------------------------------------------------------------------
// Apaga a linha e depois os dois arquivos. Se o storage falhar depois de a
// linha sumir, a foto já não aparece; sobra um arquivo órfão (só ocupa
// espaço), registrado no log com o request ID (supabase/testes/fotos.sql tem
// a consulta que lista os órfãos). Excluir a capa deixa a obra sem capa.
export async function excluirFoto(obraId: string, fotoId: string, _estado: EstadoFoto, formData: FormData): Promise<EstadoFoto> {
  const inicio = performance.now();
  const contexto = { requestId: await obterRequestId(), rota: "action:excluirFoto", obraId, fotoId };
  if (!(idsValidos(obraId, fotoId))) return { erro: ERRO_NAO_ENCONTRADA };
  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("obras_fotos")
      .delete()
      .eq("id", fotoId)
      .eq("obra_id", obraId)
      .select("caminho, caminho_miniatura");
    if (error) {
      log.error("falha ao excluir a foto", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data.length === 0) return { erro: ERRO_NAO_ENCONTRADA };
    const { error: erroArquivos } = await supabase.storage
      .from(BUCKET_FOTOS)
      .remove([data[0].caminho, data[0].caminho_miniatura]);
    if (erroArquivos) {
      log.error("foto excluída, mas os arquivos ficaram no storage (órfãos)", {
        ...contexto,
        codigo: erroArquivos.name,
        duracaoMs: msDesde(inicio),
      });
    } else {
      log.info("foto excluída", { ...contexto, duracaoMs: msDesde(inicio) });
    }
  } catch (erro) {
    log.error("falha inesperada ao excluir a foto", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }
  concluir(obraId, formData);
}
