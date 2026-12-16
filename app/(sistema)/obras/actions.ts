"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { log } from "@/lib/log";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { precisaConfirmarEntrega } from "@/lib/obras/entrega";
import { ehEtapa } from "@/lib/obras/etapas";
import { validarDatasRealizadas, type EntradaRealizadas, type ErrosRealizadas } from "@/lib/obras/realizado";
import { MENSAGEM_CONCLUIDA, verificarCoerencia } from "@/lib/obras/regras-etapa";
import { validarObra, type EntradaObra, type ErrosObra } from "@/lib/obras/validacao";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// O que as actions devolvem ao formulário quando algo dá errado.
// "valores" devolve o que foi digitado, para os campos não se apagarem.
export type EstadoFormularioObra = {
  erros: ErrosObra;
  erroGeral: string | null;
  valores: EntradaObra;
  // Só na obra nova: a entrega é antes de hoje e a pessoa ainda não
  // confirmou. O formulário mostra o aviso com a caixa de confirmação.
  confirmarEntrega?: boolean;
  // Só na edição (Tarefa 4c-3): as datas realizadas digitadas e os erros delas.
  realizadas?: EntradaRealizadas;
  errosRealizadas?: ErrosRealizadas;
};

const ERRO_SALVAR = "Não foi possível salvar a obra. Tente de novo em instantes.";
const ERRO_NAO_ENCONTRADA = "Obra não encontrada.";
const ERRO_ETAPA_MUDOU = "A etapa desta obra mudou. Recarregue a página.";
// Código do Postgres para "a chave estrangeira aponta para algo que não existe".
const VIOLACAO_CHAVE_ESTRANGEIRA = "23503";

function lerTexto(formData: FormData, campo: keyof EntradaObra): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}

function lerEntrada(formData: FormData): EntradaObra {
  return {
    clienteId: lerTexto(formData, "clienteId"),
    endereco: lerTexto(formData, "endereco"),
    valor: lerTexto(formData, "valor"),
    dataContramarco: lerTexto(formData, "dataContramarco"),
    dataMedicao: lerTexto(formData, "dataMedicao"),
    dataInicioProducao: lerTexto(formData, "dataInicioProducao"),
    dataEntrega: lerTexto(formData, "dataEntrega"),
  };
}

function lerRealizadas(formData: FormData): EntradaRealizadas {
  const ler = (campo: keyof EntradaRealizadas) => {
    const valor = formData.get(campo);
    return typeof valor === "string" ? valor : "";
  };
  return { dataInicioProducaoReal: ler("dataInicioProducaoReal"), dataEntregaReal: ler("dataEntregaReal") };
}

// Nos logs entram só: request ID, rota, duração, ids (UUIDs) e códigos de
// erro. Nunca o endereço (dado pessoal), o valor ou o nome do cliente.

export async function criarObra(
  _estadoAnterior: EstadoFormularioObra,
  formData: FormData,
): Promise<EstadoFormularioObra> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:criarObra";
  const valores = lerEntrada(formData);

  const validacao = validarObra(valores);
  if (!validacao.ok) {
    log.warn("cadastro de obra recusado: dados inválidos", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores };
  }

  // Entrega antes de hoje: não bloqueia, mas pede confirmação. Quem decide é
  // o SERVIDOR (o "hoje" de São Paulo é lido aqui, e o checkbox vem no
  // formulário): sem o checkbox marcado, nada é gravado.
  const confirmado = formData.get("confirmaEntregaPassada") === "sim";
  if (precisaConfirmarEntrega(validacao.dados.data_entrega, hojeEmSaoPaulo(new Date()), confirmado)) {
    log.info("cadastro de obra aguardando confirmação da entrega", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: null, valores, confirmarEntrega: true };
  }

  try {
    const supabase = await criarClienteServidor();
    // Sem etapa_atual: toda obra nasce no contramarco (default do banco).
    const { data, error } = await supabase.from("obras").insert(validacao.dados).select("id").single();

    if (error) {
      log.error("falha ao cadastrar obra", { requestId, rota, codigo: error.code, duracaoMs: msDesde(inicio) });
      if (error.code === VIOLACAO_CHAVE_ESTRANGEIRA) {
        return { erros: { clienteId: "Cliente não encontrado." }, erroGeral: null, valores };
      }
      return { erros: {}, erroGeral: ERRO_SALVAR, valores };
    }
    log.info("obra cadastrada", { requestId, rota, obraId: data.id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao cadastrar obra", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores };
  }

  revalidatePath("/obras");
  // Fora do try/catch: redirect() funciona "lançando" um aviso para o Next.js.
  redirect("/obras?salvo=1");
}

// O id chega pelo .bind() da página de edição; passa pelo navegador e pode
// ser alterado, por isso é conferido aqui.
export async function atualizarObra(
  id: string,
  _estadoAnterior: EstadoFormularioObra,
  formData: FormData,
): Promise<EstadoFormularioObra> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:atualizarObra";
  const valores = lerEntrada(formData);
  const realizadas = lerRealizadas(formData);

  if (!ehUuid(id)) {
    log.warn("edição de obra recusada: id inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: ERRO_NAO_ENCONTRADA, valores, realizadas };
  }

  // A etapa que a pessoa estava vendo (campo oculto). As regras de coerência
  // dependem da etapa, então julgamos com ela E gravamos só se o banco ainda
  // estiver nela (ver o .eq abaixo). É uma trava PARCIAL: protege as regras
  // de etapa; a trava completa da obra (coluna de versão) fica para a versão 2.
  const etapaVista = formData.get("etapaVista");
  if (typeof etapaVista !== "string" || !ehEtapa(etapaVista)) {
    log.warn("edição de obra recusada: etapa vista inválida", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: ERRO_ETAPA_MUDOU, valores, realizadas };
  }
  // Obra concluída fica só para leitura. (Se alguém mandar outra etapa vista
  // para uma obra concluída, o .eq("etapa_atual", ...) abaixo não encontra a
  // linha e nada é gravado.)
  if (etapaVista === "concluida") {
    log.warn("edição de obra recusada: obra concluída", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: MENSAGEM_CONCLUIDA, valores, realizadas };
  }

  const validacao = validarObra(valores);
  if (!validacao.ok) {
    log.warn("edição de obra recusada: dados inválidos", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores, realizadas };
  }

  // Coerência depois de avançar: o que já aconteceu não pode ser apagado nem
  // ir para o futuro (só voltando a etapa pelo Corrigir etapa).
  const hoje = hojeEmSaoPaulo(new Date());
  const coerencia = verificarCoerencia(
    etapaVista,
    {
      dataContramarco: validacao.dados.data_contramarco,
      dataMedicao: validacao.dados.data_medicao,
      dataInicioProducao: validacao.dados.data_inicio_producao,
      dataEntrega: validacao.dados.data_entrega,
    },
    hoje,
  );
  // Datas realizadas (Tarefa 4c-3): só valem na etapa em que existem (julgada
  // pela etapa vista, travada no update abaixo). Antes disso, o que vier do
  // navegador é ignorado e gravado como null (o CHECK de coerência exige).
  const realizadasValidadas = validarDatasRealizadas(realizadas, etapaVista, validacao.dados.data_medicao, hoje);

  const errosRealizadas = realizadasValidadas.ok ? {} : realizadasValidadas.erros;
  if (Object.keys(coerencia).length > 0 || !realizadasValidadas.ok) {
    log.warn("edição de obra recusada: incoerente com a etapa", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erros: coerencia, erroGeral: null, valores, realizadas, errosRealizadas };
  }

  try {
    const supabase = await criarClienteServidor();
    // Importante: o update NÃO inclui etapa_atual. Se incluísse, um sócio
    // com o formulário aberto há mais tempo, ao salvar uma data, desfaria
    // um avanço de etapa feito pelo outro nesse meio-tempo ("lost update").
    // A etapa muda só pelas actions próprias (Tarefa 3b).
    //
    // .select("id") devolve as linhas alteradas: um id inexistente (ou
    // bloqueado pelo RLS) altera 0 linhas SEM dar erro.
    const { data, error } = await supabase
      .from("obras")
      .update({ ...validacao.dados, ...realizadasValidadas.dados })
      .eq("id", id)
      .eq("etapa_atual", etapaVista) // trava parcial (ver acima)
      .select("id");

    if (error) {
      log.error("falha ao editar obra", { requestId, rota, obraId: id, codigo: error.code, duracaoMs: msDesde(inicio) });
      if (error.code === VIOLACAO_CHAVE_ESTRANGEIRA) {
        return { erros: { clienteId: "Cliente não encontrado." }, erroGeral: null, valores, realizadas };
      }
      return { erros: {}, erroGeral: ERRO_SALVAR, valores, realizadas };
    }
    if (data.length === 0) {
      // 0 linhas: a obra não existe, ou a etapa mudou desde que a pessoa abriu
      // a tela. Uma leitura a mais diferencia os dois casos.
      const { data: existe } = await supabase.from("obras").select("id").eq("id", id).maybeSingle();
      log.warn("edição de obra não alterou nenhuma linha", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: existe ? ERRO_ETAPA_MUDOU : ERRO_NAO_ENCONTRADA, valores, realizadas };
    }
    log.info("obra editada", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao editar obra", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores, realizadas };
  }

  // Tarefa 6b: depois de salvar pela gaveta, a pessoa continua na ficha da
  // obra, com a faixa "Obra salva." (a gaveta fecha sozinha; ver gaveta.tsx).
  revalidatePath("/obras");
  revalidatePath(`/obras/${id}`);
  redirect(`/obras/${id}?salvo=1`);
}
