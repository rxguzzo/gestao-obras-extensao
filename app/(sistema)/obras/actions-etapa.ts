"use server";

// Ações que mudam a etapa da obra. Ficam separadas do "Salvar" do formulário
// principal de propósito: a etapa nunca é gravada junto com os outros campos
// (ver "Regras de negócio" no CLAUDE.md).
//
// Concorrência (dois cliques, duas abas, os dois sócios ao mesmo tempo):
// todo update tem a condição .eq("etapa_atual", etapaEsperada). Se a etapa
// mudou entre a leitura e a gravação, o banco não altera nenhuma linha, e
// avisamos a pessoa em vez de gravar por cima ("lost update").

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { listarComprasDaObra } from "@/lib/compras/dados";
import { log } from "@/lib/log";
import { buscarObra, type Obra } from "@/lib/obras/dados";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { ehEtapa, numeroEtapa, proximaEtapa, rotuloEtapa, type Etapa } from "@/lib/obras/etapas";
import { colunasQueMudaram, datasRealizadasAoMudar } from "@/lib/obras/realizado";
import { podeAvancar, podeIrPara, type ObraParaRegras } from "@/lib/obras/regras-etapa";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

// "faltando": a lista do que impede de avançar (regras da Tarefa 4c-2),
// mostrada embaixo da mensagem de erro.
export type EstadoEtapa = { erro: string | null; faltando?: string[] };

const ERRO_NAO_ENCONTRADA = "Obra não encontrada.";
const ERRO_GRAVAR = "Não foi possível alterar a etapa. Tente de novo em instantes.";
const ERRO_ETAPA_MUDOU = "A etapa desta obra mudou. Recarregue a página.";

type Supabase = Awaited<ReturnType<typeof criarClienteServidor>>;

// Etapa atual LIDA DO BANCO (nunca a que veio do navegador).
// null = obra não existe (ou o RLS não deixa ver); lança erro se a consulta falhar.
async function lerEtapaAtual(supabase: Supabase, id: string): Promise<Etapa | null> {
  const { data, error } = await supabase.from("obras").select("etapa_atual").eq("id", id).maybeSingle();
  if (error) throw new Error(`Falha ao ler a etapa (código ${error.code}).`);
  if (!data) return null;
  if (!ehEtapa(data.etapa_atual)) throw new Error("Etapa desconhecida vinda do banco.");
  return data.etapa_atual;
}

// Os dados que as regras de etapa usam, LIDOS DO BANCO (nunca do navegador):
// as datas da obra e as compras (só o nome do material e a chegada importam).
async function lerParaRegras(obra: Obra) {
  const compras = await listarComprasDaObra(obra.id, obra.dataInicioProducao);
  const paraRegras: ObraParaRegras = {
    etapa: obra.etapa,
    dataContramarco: obra.dataContramarco,
    dataMedicao: obra.dataMedicao,
    dataInicioProducao: obra.dataInicioProducao,
    dataEntrega: obra.dataEntrega,
  };
  return { obra: paraRegras, compras };
}

// Tarefa 4c-3: as datas realizadas mudam JUNTO com a etapa, no mesmo update
// (e, portanto, com a mesma trava). Entrar em Produção grava o início
// realizado = hoje; entrar em Instalação, a entrega realizada = hoje; voltar
// para antes delas limpa. Só as colunas que mudam entram no update.
function colunasDaEtapa(obra: Obra, destino: Etapa, hoje: string) {
  const atuais = { dataInicioProducaoReal: obra.dataInicioProducaoReal, dataEntregaReal: obra.dataEntregaReal };
  return colunasQueMudaram(atuais, datasRealizadasAoMudar(destino, atuais, hoje));
}

// Depois de mudar a etapa: atualiza a lista e a ficha, e volta para a
// ficha com a faixa "Etapa atualizada.".
function concluir(id: string): never {
  revalidatePath("/obras");
  revalidatePath(`/obras/${id}`);
  redirect(`/obras/${id}?etapa=1`);
}

// O id chega pelo .bind() da página. O formulário manda só "etapaVista":
// a etapa que a pessoa estava vendo na tela (campo oculto).
//
// Por que a etapaVista? Testado no navegador: sem ela, uma aba aberta antes
// (mostrando "Medição") avançava a partir da etapa do BANCO, que outra aba
// já tinha mudado para "Planejamento", e a obra ia parar em "Produção":
// avançava duas vezes sem aviso. Com ela, o servidor recusa quando o banco
// não está mais na etapa que a pessoa viu.
//
// A etapaVista não é confiável para segurança (dá para alterá-la no
// navegador). Ela é só uma pré-condição; o próximo passo continua sendo
// calculado a partir da etapa LIDA DO BANCO.
export async function avancarEtapa(id: string, _estado: EstadoEtapa, formData: FormData): Promise<EstadoEtapa> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:avancarEtapa";
  const etapaVista = formData.get("etapaVista");

  if (!ehUuid(id)) {
    log.warn("avanço de etapa recusado: id inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erro: ERRO_NAO_ENCONTRADA };
  }
  if (typeof etapaVista !== "string" || !ehEtapa(etapaVista)) {
    log.warn("avanço de etapa recusado: etapa vista inválida", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erro: ERRO_ETAPA_MUDOU };
  }

  try {
    const supabase = await criarClienteServidor();
    const etapaLida = await lerEtapaAtual(supabase, id);
    if (!etapaLida) {
      log.warn("avanço de etapa: obra não encontrada", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_NAO_ENCONTRADA };
    }

    // A pessoa viu uma etapa, mas o banco está em outra (outra aba, o
    // outro sócio, um segundo clique): não avança.
    if (etapaLida !== etapaVista) {
      // Mesmo sentido do log do "Corrigir": anterior = a que a pessoa via,
      // nova = a que ela pretendia gravar (que não foi gravada).
      log.warn("avanço de etapa não aplicado: a etapa mudou", {
        requestId,
        rota,
        obraId: id,
        etapaAnterior: etapaVista,
        etapaNova: proximaEtapa(etapaVista) ?? undefined,
        duracaoMs: msDesde(inicio),
      });
      return { erro: ERRO_ETAPA_MUDOU };
    }

    const proxima = proximaEtapa(etapaLida);
    if (!proxima) {
      log.warn("avanço de etapa recusado: obra já concluída", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
      return { erro: "Esta obra já está concluída." };
    }

    // Regras de avanço (Tarefa 4c-2), com obra e compras lidas do banco.
    // O botão já aparece bloqueado na tela, mas é aqui que a regra vale:
    // um clique (ou uma chamada direta) com algo faltando é recusado.
    const obraLida = await buscarObra(id);
    if (!obraLida) return { erro: ERRO_NAO_ENCONTRADA };
    const dados = await lerParaRegras(obraLida);
    const hoje = hojeEmSaoPaulo(new Date());
    const regra = podeAvancar(dados.obra, dados.compras, hoje);
    if (!regra.ok) {
      log.warn("avanço de etapa recusado: falta cumprir a etapa", {
        requestId,
        rota,
        obraId: id,
        etapaAnterior: etapaLida,
        etapaNova: proxima,
        duracaoMs: msDesde(inicio),
      });
      return { erro: `Ainda não dá para avançar para ${rotuloEtapa(proxima)}. Falta:`, faltando: regra.faltando };
    }

    // A trava: só grava se a etapa no banco AINDA for a que acabamos de ler.
    const { data, error } = await supabase
      .from("obras")
      .update({ etapa_atual: proxima, ...colunasDaEtapa(obraLida, proxima, hoje) })
      .eq("id", id)
      .eq("etapa_atual", etapaLida)
      .select("id");

    if (error) {
      log.error("falha ao avançar etapa", { requestId, rota, obraId: id, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data.length === 0) {
      // Outra aba ou o outro sócio mudou a etapa entre a leitura e a gravação.
      log.warn("avanço de etapa não aplicado: a etapa mudou", {
        requestId,
        rota,
        obraId: id,
        etapaAnterior: etapaLida,
        etapaNova: proxima,
        duracaoMs: msDesde(inicio),
      });
      return { erro: ERRO_ETAPA_MUDOU };
    }

    log.info("etapa avançada", {
      requestId,
      rota,
      obraId: id,
      etapaAnterior: etapaLida,
      etapaNova: proxima,
      duracaoMs: msDesde(inicio),
    });
  } catch (erro) {
    log.error("falha inesperada ao avançar etapa", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }

  // Fora do try/catch: redirect() funciona "lançando" um aviso para o Next.js.
  concluir(id);
}

// Corrigir = escolher qualquer etapa (inclusive voltar), para consertar um
// clique errado. O formulário manda duas etapas:
// - "etapa": a escolhida no select;
// - "etapaVista": a que a pessoa estava vendo na tela (campo oculto).
// O campo oculto NÃO é confiável para segurança (dá para alterá-lo no
// navegador); aqui ele é só uma pré-condição: se não bater com o banco,
// o pior que acontece é a pessoa receber o aviso e conferir.
export async function corrigirEtapa(id: string, _estado: EstadoEtapa, formData: FormData): Promise<EstadoEtapa> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:corrigirEtapa";

  const etapa = formData.get("etapa");
  const etapaVista = formData.get("etapaVista");

  if (!ehUuid(id)) {
    log.warn("correção de etapa recusada: id inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erro: ERRO_NAO_ENCONTRADA };
  }
  // As duas precisam ser uma das 7 etapas da lista.
  if (typeof etapa !== "string" || !ehEtapa(etapa) || typeof etapaVista !== "string" || !ehEtapa(etapaVista)) {
    log.warn("correção de etapa recusada: etapa inválida", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio) });
    return { erro: "Escolha uma etapa da lista." };
  }
  if (etapa === etapaVista) {
    return { erro: "A obra já está nessa etapa." };
  }

  try {
    const supabase = await criarClienteServidor();
    const hoje = hojeEmSaoPaulo(new Date());

    // A obra é lida nas duas direções: para frente, pelas regras do caminho;
    // nas duas, pelas datas realizadas que mudam junto com a etapa.
    const obraLida = await buscarObra(id);
    if (!obraLida) return { erro: ERRO_NAO_ENCONTRADA };
    if (obraLida.etapa !== etapaVista) {
      return { erro: `A etapa desta obra mudou para ${rotuloEtapa(obraLida.etapa)}. Confira antes de alterar.` };
    }

    // Para FRENTE: cada etapa do caminho precisa estar cumprida (não dá para
    // pular). Para trás é livre (corrigir clique errado, reabrir obra concluída).
    if (numeroEtapa(etapa) > numeroEtapa(etapaVista)) {
      const dados = await lerParaRegras(obraLida);
      const caminho = podeIrPara(dados.obra, dados.compras, hoje, etapa);
      if (!caminho.ok) {
        log.warn("correção de etapa recusada: etapa do caminho não cumprida", {
          requestId,
          rota,
          obraId: id,
          etapaAnterior: etapaVista,
          etapaNova: etapa,
          duracaoMs: msDesde(inicio),
        });
        return {
          erro: `Ainda não dá para ir para ${rotuloEtapa(etapa)}. Para entrar em ${rotuloEtapa(caminho.etapaBloqueada)}, falta:`,
          faltando: caminho.faltando,
        };
      }
    }

    // A trava: só grava se a etapa no banco ainda for a que a pessoa via.
    const { data, error } = await supabase
      .from("obras")
      .update({ etapa_atual: etapa, ...colunasDaEtapa(obraLida, etapa, hoje) })
      .eq("id", id)
      .eq("etapa_atual", etapaVista)
      .select("id");

    if (error) {
      log.error("falha ao corrigir etapa", { requestId, rota, obraId: id, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data.length === 0) {
      // 0 linhas: ou a obra não existe, ou a etapa mudou. Lemos de novo
      // para dizer à pessoa em que etapa a obra está agora.
      const atual = await lerEtapaAtual(supabase, id);
      log.warn("correção de etapa não aplicada", {
        requestId,
        rota,
        obraId: id,
        etapaAnterior: etapaVista,
        etapaNova: etapa,
        duracaoMs: msDesde(inicio),
      });
      if (!atual) return { erro: ERRO_NAO_ENCONTRADA };
      return { erro: `A etapa desta obra mudou para ${rotuloEtapa(atual)}. Confira antes de alterar.` };
    }

    log.info("etapa corrigida", {
      requestId,
      rota,
      obraId: id,
      etapaAnterior: etapaVista,
      etapaNova: etapa,
      duracaoMs: msDesde(inicio),
    });
  } catch (erro) {
    log.error("falha inesperada ao corrigir etapa", { requestId, rota, obraId: id, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }

  concluir(id);
}
