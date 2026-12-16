"use server";

// Ações das parcelas de uma obra (Etapa 5). Cada uma é um formulário pequeno
// e separado, como as compras.
//
// Trava otimista (como nas compras): os formulários que ALTERAM uma parcela
// mandam, em campo oculto, o que a pessoa VIU (valor, vencimento ou data de
// recebimento). O update só grava se o banco ainda tiver esses valores; se o
// outro sócio mudou antes, nada é gravado por cima e aparece um aviso.
//
// Obra concluída: as parcelas continuam editáveis (o pagamento costuma vir
// depois da entrega). As compras de obra concluída continuam travadas.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { centavosDeDecimal } from "@/lib/financeiro/dinheiro";
import { validarParcela, validarRecebimento, type ErrosParcela } from "@/lib/financeiro/validacao";
import { log } from "@/lib/log";
import { hojeEmSaoPaulo, validarData } from "@/lib/obras/datas";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { hrefDaAba } from "@/lib/obras/abas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

export type EstadoParcela = { erro: string | null; erros?: ErrosParcela };

const ERRO_NAO_ENCONTRADA = "Parcela não encontrada.";
const ERRO_ALTERADA = "Esta parcela foi alterada por outra pessoa. Recarregue a página.";
const ERRO_GRAVAR = "Não foi possível salvar a parcela. Tente de novo em instantes.";
const VIOLACAO_CHAVE_ESTRANGEIRA = "23503";

function lerTexto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}

// "Visto" de valor: um decimal como o banco devolve ("16200.00").
function valorVistoValido(visto: string): boolean {
  try {
    centavosDeDecimal(visto);
    return true;
  } catch {
    return false;
  }
}

// Volta para a ficha, na aba Financeiro, com a faixa "Financeiro atualizado.".
function concluir(obraId: string): never {
  revalidatePath(`/obras/${obraId}`);
  revalidatePath("/financeiro");
  redirect(hrefDaAba(obraId, "financeiro", "financeiro", { financeiro: "1" }));
}

type Trava = { valor?: string; vencimento?: string; recebidaEm?: string };
type Mudanca = { valor?: string; vencimento?: string; recebida_em?: string | null };

// Grava a parcela com a trava. Devolve null se gravou, ou a mensagem de erro.
async function gravarComTrava(dados: {
  rota: string;
  obraId: string;
  parcelaId: string;
  mudanca: Mudanca;
  trava: Trava;
}): Promise<string | null> {
  const inicio = performance.now();
  const contexto = { requestId: await obterRequestId(), rota: dados.rota, obraId: dados.obraId, parcelaId: dados.parcelaId };

  try {
    const supabase = await criarClienteServidor();
    let consulta = supabase
      .from("parcelas")
      .update(dados.mudanca)
      .eq("id", dados.parcelaId)
      // A parcela precisa ser DESTA obra (o id da obra vem da URL da página).
      .eq("obra_id", dados.obraId);
    const { valor, vencimento, recebidaEm } = dados.trava;
    if (valor !== undefined) consulta = consulta.eq("valor", valor);
    if (vencimento !== undefined) consulta = consulta.eq("vencimento", vencimento);
    // "Não havia recebimento" precisa de "is null" (em SQL, null = null não é verdadeiro).
    if (recebidaEm !== undefined) {
      consulta = recebidaEm === "" ? consulta.is("recebida_em", null) : consulta.eq("recebida_em", recebidaEm);
    }
    const { data, error } = await consulta.select("id");

    if (error) {
      log.error("falha ao alterar parcela", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return ERRO_GRAVAR;
    }
    if (data.length === 0) {
      const existe = await parcelaExiste(dados.obraId, dados.parcelaId);
      log.warn("alteração de parcela não aplicada", { ...contexto, duracaoMs: msDesde(inicio) });
      return existe ? ERRO_ALTERADA : ERRO_NAO_ENCONTRADA;
    }
    log.info("parcela alterada", { ...contexto, duracaoMs: msDesde(inicio) });
    return null;
  } catch (erro) {
    log.error("falha inesperada ao alterar parcela", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return ERRO_GRAVAR;
  }
}

async function parcelaExiste(obraId: string, parcelaId: string): Promise<boolean> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("parcelas").select("id").eq("id", parcelaId).eq("obra_id", obraId).maybeSingle();
  return Boolean(data);
}

// --- Adicionar parcela ---------------------------------------------------------
export async function adicionarParcela(obraId: string, _estado: EstadoParcela, formData: FormData): Promise<EstadoParcela> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:adicionarParcela";
  if (!ehUuid(obraId)) return { erro: "Obra não encontrada." };

  const validacao = validarParcela({ valor: lerTexto(formData, "valor"), vencimento: lerTexto(formData, "vencimento") });
  if (!validacao.ok) return { erro: null, erros: validacao.erros };

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("parcelas")
      .insert({ obra_id: obraId, valor: validacao.dados.valor, vencimento: validacao.dados.vencimento })
      .select("id")
      .single();
    if (error) {
      const contexto = { requestId, rota, obraId, codigo: error.code, duracaoMs: msDesde(inicio) };
      if (error.code === VIOLACAO_CHAVE_ESTRANGEIRA) {
        log.warn("parcela não adicionada: obra inexistente", contexto);
        return { erro: "Obra não encontrada. Recarregue a página." };
      }
      log.error("falha ao adicionar parcela", contexto);
      return { erro: ERRO_GRAVAR };
    }
    log.info("parcela adicionada", { requestId, rota, obraId, parcelaId: data.id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao adicionar parcela", { requestId, rota, obraId, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }
  concluir(obraId);
}

// --- Editar valor e vencimento ---------------------------------------------------
// Também é o caminho do pagamento parcial (decisão provisória): diminuir o
// valor desta parcela e adicionar outra com o restante.
export async function editarParcela(
  obraId: string,
  parcelaId: string,
  _estado: EstadoParcela,
  formData: FormData,
): Promise<EstadoParcela> {
  if (!ehUuid(obraId) || !ehUuid(parcelaId)) return { erro: ERRO_NAO_ENCONTRADA };
  const valorVisto = lerTexto(formData, "valorVisto");
  const vencimentoVisto = lerTexto(formData, "vencimentoVisto");
  // Também o recebimento visto: se a outra pessoa marcou "Recebida" enquanto
  // esta editava, mudar o valor mudaria o "Recebido" sem ninguém perceber.
  const recebidaVista = lerTexto(formData, "recebidaVista");
  if (!valorVistoValido(valorVisto) || !validarData(vencimentoVisto)) return { erro: ERRO_ALTERADA };
  if (recebidaVista !== "" && !validarData(recebidaVista)) return { erro: ERRO_ALTERADA };

  const validacao = validarParcela({ valor: lerTexto(formData, "valor"), vencimento: lerTexto(formData, "vencimento") });
  if (!validacao.ok) return { erro: null, erros: validacao.erros };

  const erro = await gravarComTrava({
    rota: "action:editarParcela",
    obraId,
    parcelaId,
    mudanca: { valor: validacao.dados.valor, vencimento: validacao.dados.vencimento },
    trava: { valor: valorVisto, vencimento: vencimentoVisto, recebidaEm: recebidaVista },
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Recebida (botão: grava o HOJE de São Paulo, calculado no servidor) ---------
export async function registrarRecebimentoHoje(
  obraId: string,
  parcelaId: string,
  _estado: EstadoParcela,
  formData: FormData,
): Promise<EstadoParcela> {
  return gravarRecebimento(obraId, parcelaId, formData, hojeEmSaoPaulo(new Date()), "action:registrarRecebimentoHoje");
}

// --- Recebida em outra data / corrigir a data do recebimento ---------------------
export async function registrarRecebimento(
  obraId: string,
  parcelaId: string,
  _estado: EstadoParcela,
  formData: FormData,
): Promise<EstadoParcela> {
  return gravarRecebimento(obraId, parcelaId, formData, lerTexto(formData, "data"), "action:registrarRecebimento");
}

async function gravarRecebimento(
  obraId: string,
  parcelaId: string,
  formData: FormData,
  data: string,
  rota: string,
): Promise<EstadoParcela> {
  if (!ehUuid(obraId) || !ehUuid(parcelaId)) return { erro: ERRO_NAO_ENCONTRADA };
  const visto = lerTexto(formData, "recebidaVista");
  if (visto !== "" && !validarData(visto)) return { erro: ERRO_ALTERADA };
  const erroData = validarRecebimento(data, hojeEmSaoPaulo(new Date()));
  if (erroData) return { erro: erroData };

  const erro = await gravarComTrava({ rota, obraId, parcelaId, mudanca: { recebida_em: data }, trava: { recebidaEm: visto } });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Desfazer o recebimento (clique errado) ---------------------------------------
export async function desfazerRecebimento(
  obraId: string,
  parcelaId: string,
  _estado: EstadoParcela,
  formData: FormData,
): Promise<EstadoParcela> {
  if (!ehUuid(obraId) || !ehUuid(parcelaId)) return { erro: ERRO_NAO_ENCONTRADA };
  const visto = lerTexto(formData, "recebidaVista");
  if (!validarData(visto)) return { erro: ERRO_ALTERADA };

  const erro = await gravarComTrava({
    rota: "action:desfazerRecebimento",
    obraId,
    parcelaId,
    mudanca: { recebida_em: null },
    trava: { recebidaEm: visto },
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Excluir (parcela lançada por engano) -----------------------------------------
// Só parcela ainda NÃO recebida, e só se o valor e o vencimento forem os que
// a pessoa viu (mesma trava das alterações).
export async function excluirParcela(
  obraId: string,
  parcelaId: string,
  _estado: EstadoParcela,
  formData: FormData,
): Promise<EstadoParcela> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:excluirParcela";
  if (!ehUuid(obraId) || !ehUuid(parcelaId)) return { erro: ERRO_NAO_ENCONTRADA };
  const valorVisto = lerTexto(formData, "valorVisto");
  const vencimentoVisto = lerTexto(formData, "vencimentoVisto");
  if (!valorVistoValido(valorVisto) || !validarData(vencimentoVisto)) return { erro: ERRO_ALTERADA };

  const contexto = { requestId, rota, obraId, parcelaId };
  try {
    const supabase = await criarClienteServidor();
    const { data: atual } = await supabase
      .from("parcelas")
      .select("recebida_em")
      .eq("id", parcelaId)
      .eq("obra_id", obraId)
      .maybeSingle();
    if (!atual) return { erro: ERRO_NAO_ENCONTRADA };
    if (atual.recebida_em) return { erro: "Desfaça o recebimento antes de excluir a parcela." };

    const { data, error } = await supabase
      .from("parcelas")
      .delete()
      .eq("id", parcelaId)
      .eq("obra_id", obraId)
      .eq("valor", valorVisto)
      .eq("vencimento", vencimentoVisto)
      // Se o recebimento for registrado entre a leitura acima e aqui, não exclui.
      .is("recebida_em", null)
      .select("id");
    if (error) {
      log.error("falha ao excluir parcela", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_GRAVAR };
    }
    if (data.length === 0) {
      log.warn("exclusão de parcela não aplicada", { ...contexto, duracaoMs: msDesde(inicio) });
      return { erro: ERRO_ALTERADA };
    }
    log.info("parcela excluída", { ...contexto, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao excluir parcela", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }
  concluir(obraId);
}
