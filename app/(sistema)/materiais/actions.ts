"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { log } from "@/lib/log";
import { validarMaterial, type EntradaMaterial, type ErrosMaterial } from "@/lib/materiais/validacao";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// O que as actions devolvem ao formulário quando algo dá errado.
// "valores" devolve o que foi digitado, para os campos não se apagarem.
export type EstadoFormularioMaterial = {
  erros: ErrosMaterial;
  erroGeral: string | null;
  valores: EntradaMaterial;
};

const ERRO_SALVAR = "Não foi possível salvar o material. Tente de novo em instantes.";
const ERRO_NAO_ENCONTRADO = "Material não encontrado.";
const ERRO_ALTERADO = "Este material foi alterado por outra pessoa. Recarregue a página.";
// Código do Postgres para "valor repetido num índice único" (aqui: o nome).
const VIOLACAO_UNICIDADE = "23505";
const ERRO_NOME_REPETIDO = "Já existe um material com esse nome.";

function lerTexto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}

function lerEntrada(formData: FormData): EntradaMaterial {
  return { nome: lerTexto(formData, "nome"), prazo: lerTexto(formData, "prazo") };
}

// Logs: request ID, rota, duração, materialId e código de erro.

export async function criarMaterial(
  _estadoAnterior: EstadoFormularioMaterial,
  formData: FormData,
): Promise<EstadoFormularioMaterial> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:criarMaterial";
  const valores = lerEntrada(formData);

  const validacao = validarMaterial(valores);
  if (!validacao.ok) {
    log.warn("cadastro de material recusado: dados inválidos", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores };
  }

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase.from("materiais").insert(validacao.dados).select("id").single();

    if (error) {
      // Nome repetido (sem diferenciar maiúsculas): quem sabe é o índice único do banco.
      if (error.code === VIOLACAO_UNICIDADE) {
        log.warn("cadastro de material recusado: nome repetido", { requestId, rota, duracaoMs: msDesde(inicio) });
        return { erros: { nome: ERRO_NOME_REPETIDO }, erroGeral: null, valores };
      }
      log.error("falha ao cadastrar material", { requestId, rota, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: ERRO_SALVAR, valores };
    }
    log.info("material cadastrado", { requestId, rota, materialId: data.id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao cadastrar material", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores };
  }

  revalidatePath("/materiais");
  // Fora do try/catch: redirect() funciona "lançando" um aviso para o Next.js.
  redirect("/materiais?salvo=1");
}

// Trava otimista: o formulário manda, em campos ocultos, o nome e o prazo
// que a pessoa VIU ao abrir a edição ("nomeVisto" e "prazoVisto"). O update
// só grava se o banco ainda tiver esses valores; se o outro sócio salvou
// antes, nada é gravado por cima e a pessoa recebe um aviso.
// Os campos ocultos não são confiáveis para segurança (dá para alterá-los
// no navegador): são só uma pré-condição. No pior caso, aparece o aviso.
export async function atualizarMaterial(
  id: string,
  _estadoAnterior: EstadoFormularioMaterial,
  formData: FormData,
): Promise<EstadoFormularioMaterial> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:atualizarMaterial";
  const valores = lerEntrada(formData);
  const nomeVisto = lerTexto(formData, "nomeVisto");
  const prazoVisto = lerTexto(formData, "prazoVisto");

  if (!ehUuid(id)) {
    log.warn("edição de material recusada: id inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: ERRO_NAO_ENCONTRADO, valores };
  }
  // Pré-condição malformada: tratamos como "mudou" (não dá para comparar).
  if (nomeVisto === "" || !/^\d+$/.test(prazoVisto)) {
    log.warn("edição de material recusada: valores vistos inválidos", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: ERRO_ALTERADO, valores };
  }

  const validacao = validarMaterial(valores);
  if (!validacao.ok) {
    log.warn("edição de material recusada: dados inválidos", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores };
  }

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("materiais")
      .update(validacao.dados)
      .eq("id", id)
      .eq("nome", nomeVisto)
      .eq("prazo_dias", Number(prazoVisto))
      .select("id");

    if (error) {
      if (error.code === VIOLACAO_UNICIDADE) {
        log.warn("edição de material recusada: nome repetido", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio) });
        return { erros: { nome: ERRO_NOME_REPETIDO }, erroGeral: null, valores };
      }
      log.error("falha ao editar material", { requestId, rota, materialId: id, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: ERRO_SALVAR, valores };
    }

    if (data.length === 0) {
      // 0 linhas: ou o material não existe, ou alguém mudou nome/prazo.
      // Uma leitura a mais diferencia os dois casos para a mensagem.
      const { data: existe } = await supabase.from("materiais").select("id").eq("id", id).maybeSingle();
      log.warn("edição de material não aplicada", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: existe ? ERRO_ALTERADO : ERRO_NAO_ENCONTRADO, valores };
    }
    log.info("material editado", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao editar material", { requestId, rota, materialId: id, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores };
  }

  revalidatePath("/materiais");
  redirect("/materiais?salvo=1");
}
