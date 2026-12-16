"use server";

// Ações das compras de uma obra. Cada uma é um formulário pequeno e
// separado, nunca junto com o "Salvar" da obra.
//
// Trava otimista (ver CLAUDE.md): os formulários que ALTERAM uma compra
// mandam, em campo oculto, o valor que a pessoa VIU ("ajustadaVista",
// "pedidoVisto" ou "chegadaVista", vazio quando não havia data). O update só grava se o banco
// ainda tiver esse valor; se outra aba ou o outro sócio mudou antes, nada é
// gravado por cima e a pessoa recebe um aviso. O campo oculto não é
// confiável para segurança: é só uma pré-condição.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { lerValorEmReais, ehDecimalDoBanco } from "@/lib/financeiro/dinheiro";
import { log } from "@/lib/log";
import { validarChegada, validarPedido } from "@/lib/compras/validacao";
import { hojeEmSaoPaulo, validarData } from "@/lib/obras/datas";
import { ehEtapa } from "@/lib/obras/etapas";
import { podeAlterarCompra, type AcaoCompra } from "@/lib/obras/regras-etapa";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { hrefDaAba } from "@/lib/obras/abas";
import { criarClienteServidor } from "@/lib/supabase/server";
import { ehUuid } from "@/lib/uuid";

export type EstadoCompra = { erro: string | null };

const ERRO_NAO_ENCONTRADA = "Compra não encontrada.";
const ERRO_ALTERADA = "Esta compra foi alterada por outra pessoa. Recarregue a página.";
const ERRO_GRAVAR = "Não foi possível salvar a compra. Tente de novo em instantes.";
const ERRO_DATA = "Informe uma data válida.";
// Códigos do Postgres: valor repetido num unique / chave estrangeira inválida.
const VIOLACAO_UNICIDADE = "23505";
const VIOLACAO_CHAVE_ESTRANGEIRA = "23503";
// Código do Postgres para "um CHECK recusou" (ex.: chegada antes do pedido,
// porque outra aba mudou o pedido entre a leitura e a gravação).
const VIOLACAO_CHECK = "23514";
const ERRO_CHECK = "Confira as datas: a compra mudou. Recarregue a página.";

type Campo = "data_iniciar_ajustada" | "data_pedido" | "data_chegada_real" | "valor";

function lerTexto(formData: FormData, campo: string): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim() : "";
}

// "Visto" vazio = não havia data; senão, precisa ser uma data válida.
function vistoValido(visto: string): boolean {
  return visto === "" || validarData(visto);
}

const ERRO_ETAPA_MUDOU = "A etapa desta obra mudou. Recarregue a página.";

// Regras de etapa nas compras (Tarefa 4c-2): obra concluída não muda nada;
// em Produção ou depois, não dá para desfazer pedido nem chegada.
// A etapa é LIDA DO BANCO e comparada com a que a pessoa viu ("etapaVista",
// campo oculto): se mudou, a tela está desatualizada e nada é gravado.
//
// Janela pequena: entre esta leitura e a gravação da compra, outra aba
// poderia mudar a etapa. A tabela de compras não tem a etapa, então o update
// não consegue filtrar por ela. Fechar 100% exigiria fazer as duas coisas
// numa função dentro do Postgres (versão 2, se for preciso).
async function conferirEtapa(obraId: string, formData: FormData, acao: AcaoCompra): Promise<string | null> {
  const etapaVista = lerTexto(formData, "etapaVista");
  const supabase = await criarClienteServidor();
  const { data: obra } = await supabase.from("obras").select("etapa_atual").eq("id", obraId).maybeSingle();
  if (!obra) return "Obra não encontrada.";
  if (!ehEtapa(etapaVista) || obra.etapa_atual !== etapaVista) return ERRO_ETAPA_MUDOU;
  return podeAlterarCompra(etapaVista, acao);
}

// Depois de qualquer ação: atualiza a ficha da obra e volta para ela,
// na aba Compras (?aba=compras), rolando até a seção, com a faixa "Compra atualizada.".
// "adicionada" (só no adicionarCompra): o id da compra nova, para a página
// conferir no banco se a data de iniciar já passou ("prazo impossível").
function concluir(obraId: string, adicionada?: string): never {
  revalidatePath(`/obras/${obraId}`);
  redirect(hrefDaAba(obraId, "compras", "compras", adicionada ? { compra: "1", adicionada } : { compra: "1" }));
}

// Grava UMA coluna da compra com a trava. Devolve null se gravou, ou a
// mensagem de erro para a pessoa.
async function gravarComTrava(dados: {
  rota: string;
  obraId: string;
  compraId: string;
  campo: Campo;
  novo: string | null;
  visto: string;
}): Promise<string | null> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const { rota, obraId, compraId, campo, novo, visto } = dados;
  const contexto = { requestId, rota, obraId, compraId };

  try {
    const supabase = await criarClienteServidor();
    let consulta = supabase
      .from("compras")
      .update({ [campo]: novo })
      .eq("id", compraId)
      // A compra precisa ser DESTA obra (o id da obra vem da URL da página).
      .eq("obra_id", obraId);
    // A trava: "igual ao que a pessoa viu". Para "não havia data", o SQL
    // precisa de "is null" (em SQL, null = null não é verdadeiro).
    consulta = visto === "" ? consulta.is(campo, null) : consulta.eq(campo, visto);
    const { data, error } = await consulta.select("id");

    if (error) {
      if (error.code === VIOLACAO_CHECK) {
        log.warn("alteração de compra recusada pelo banco (CHECK)", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
        return ERRO_CHECK;
      }
      log.error("falha ao alterar compra", { ...contexto, codigo: error.code, duracaoMs: msDesde(inicio) });
      return ERRO_GRAVAR;
    }
    if (data.length === 0) {
      // 0 linhas: a compra não existe (nesta obra) ou alguém mudou antes.
      const { data: existe } = await supabase
        .from("compras")
        .select("id")
        .eq("id", compraId)
        .eq("obra_id", obraId)
        .maybeSingle();
      log.warn("alteração de compra não aplicada", { ...contexto, duracaoMs: msDesde(inicio) });
      return existe ? ERRO_ALTERADA : ERRO_NAO_ENCONTRADA;
    }
    log.info("compra alterada", { ...contexto, duracaoMs: msDesde(inicio) });
    return null;
  } catch (erro) {
    log.error("falha inesperada ao alterar compra", { ...contexto, duracaoMs: msDesde(inicio), erro });
    return ERRO_GRAVAR;
  }
}

// --- Adicionar compra -------------------------------------------------------
// Sem trava: quem impede o mesmo material duas vezes é o unique do banco
// (por exemplo, com duas abas abertas).
export async function adicionarCompra(obraId: string, _estado: EstadoCompra, formData: FormData): Promise<EstadoCompra> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:adicionarCompra";
  const materialId = lerTexto(formData, "materialId");

  if (!ehUuid(obraId)) return { erro: "Obra não encontrada." };
  if (!ehUuid(materialId)) return { erro: "Escolha o material." };
  const bloqueio = await conferirEtapa(obraId, formData, "adicionar");
  if (bloqueio) return { erro: bloqueio };
  let compraNova: string;

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase
      .from("compras")
      .insert({ obra_id: obraId, material_id: materialId })
      .select("id")
      .single();

    if (error) {
      const contexto = { requestId, rota, obraId, materialId, codigo: error.code, duracaoMs: msDesde(inicio) };
      if (error.code === VIOLACAO_UNICIDADE) {
        log.warn("compra não adicionada: material repetido", contexto);
        return { erro: "Este material já foi adicionado a esta obra." };
      }
      if (error.code === VIOLACAO_CHAVE_ESTRANGEIRA) {
        log.warn("compra não adicionada: obra ou material inexistente", contexto);
        return { erro: "Material ou obra não encontrados. Recarregue a página." };
      }
      log.error("falha ao adicionar compra", contexto);
      return { erro: ERRO_GRAVAR };
    }
    log.info("compra adicionada", { requestId, rota, obraId, materialId, compraId: data.id, duracaoMs: msDesde(inicio) });
    compraNova = data.id;
  } catch (erro) {
    log.error("falha inesperada ao adicionar compra", { requestId, rota, obraId, duracaoMs: msDesde(inicio), erro });
    return { erro: ERRO_GRAVAR };
  }

  concluir(obraId, compraNova);
}

// --- Ajustar a data de iniciar ----------------------------------------------
export async function ajustarDataIniciar(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const data = lerTexto(formData, "data");
  const visto = lerTexto(formData, "ajustadaVista");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "ajustar");
  if (bloqueio) return { erro: bloqueio };
  if (!validarData(data)) return { erro: ERRO_DATA };
  if (!vistoValido(visto)) return { erro: ERRO_ALTERADA };

  const erro = await gravarComTrava({
    rota: "action:ajustarDataIniciar",
    obraId,
    compraId,
    campo: "data_iniciar_ajustada",
    novo: data,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Voltar ao cálculo automático (limpar o ajuste) --------------------------
export async function voltarAoCalculo(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const visto = lerTexto(formData, "ajustadaVista");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "voltarAoCalculo");
  if (bloqueio) return { erro: bloqueio };
  // Só faz sentido se a pessoa viu um ajuste; senão, a tela está desatualizada.
  if (visto === "" || !validarData(visto)) return { erro: ERRO_ALTERADA };

  const erro = await gravarComTrava({
    rota: "action:voltarAoCalculo",
    obraId,
    compraId,
    campo: "data_iniciar_ajustada",
    novo: null,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Registrar (ou corrigir) a chegada --------------------------------------
// Com a data escolhida no formulário (menu ⋯ da ficha: outra data ou correção).
export async function registrarChegada(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  return gravarChegada(obraId, compraId, formData, lerTexto(formData, "data"), "action:registrarChegada");
}

// Botão "Chegou" da ficha (Tarefa 6b): grava a chegada com o HOJE de São
// Paulo, calculado aqui no servidor (como o "Pedido feito"). O navegador
// não manda data. Mesmas regras e mesma trava da chegada com data.
export async function registrarChegadaHoje(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  return gravarChegada(obraId, compraId, formData, hojeEmSaoPaulo(new Date()), "action:registrarChegadaHoje");
}

async function gravarChegada(
  obraId: string,
  compraId: string,
  formData: FormData,
  data: string,
  rota: string,
): Promise<EstadoCompra> {
  const visto = lerTexto(formData, "chegadaVista");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "chegada");
  if (bloqueio) return { erro: bloqueio };
  if (!vistoValido(visto)) return { erro: ERRO_ALTERADA };

  // A regra da chegada depende do PEDIDO que está no banco (não de um valor
  // vindo do navegador): chegada só com pedido e não antes dele. E não no
  // futuro, com o "hoje" de São Paulo (não o do servidor, que roda em UTC).
  const supabase = await criarClienteServidor();
  const { data: compra } = await supabase
    .from("compras")
    .select("data_pedido")
    .eq("id", compraId)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (!compra) return { erro: ERRO_NAO_ENCONTRADA };
  const erroChegada = validarChegada(data, compra.data_pedido, hojeEmSaoPaulo(new Date()));
  if (erroChegada) return { erro: erroChegada };

  // Se o pedido mudar entre a leitura acima e a gravação, o CHECK do banco
  // recusa (cai no ERRO_CHECK do gravarComTrava).
  const erro = await gravarComTrava({
    rota,
    obraId,
    compraId,
    campo: "data_chegada_real",
    novo: data,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Desfazer a chegada (clique errado) -------------------------------------
export async function desfazerChegada(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const visto = lerTexto(formData, "chegadaVista");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "desfazerChegada");
  if (bloqueio) return { erro: bloqueio };
  if (visto === "" || !validarData(visto)) return { erro: ERRO_ALTERADA };

  const erro = await gravarComTrava({
    rota: "action:desfazerChegada",
    obraId,
    compraId,
    campo: "data_chegada_real",
    novo: null,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Pedido feito -------------------------------------------------------------
// O botão não manda data: o pedido é registrado com o HOJE de São Paulo,
// calculado aqui no servidor. "pedidoVisto" vazio = a pessoa viu "sem pedido".
export async function registrarPedido(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const visto = lerTexto(formData, "pedidoVisto");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "pedido");
  if (bloqueio) return { erro: bloqueio };
  if (!vistoValido(visto)) return { erro: ERRO_ALTERADA };

  const erro = await gravarComTrava({
    rota: "action:registrarPedido",
    obraId,
    compraId,
    campo: "data_pedido",
    novo: hojeEmSaoPaulo(new Date()),
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Corrigir a data do pedido ------------------------------------------------
export async function corrigirPedido(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const data = lerTexto(formData, "data");
  const visto = lerTexto(formData, "pedidoVisto");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "corrigirPedido");
  if (bloqueio) return { erro: bloqueio };
  if (visto === "" || !validarData(visto)) return { erro: ERRO_ALTERADA };

  // A regra "pedido não pode ser depois da chegada" usa a chegada que está
  // no BANCO (não um valor vindo do navegador).
  const supabase = await criarClienteServidor();
  const { data: compra } = await supabase
    .from("compras")
    .select("data_chegada_real")
    .eq("id", compraId)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (!compra) return { erro: ERRO_NAO_ENCONTRADA };

  const erroPedido = validarPedido(data, compra.data_chegada_real, hojeEmSaoPaulo(new Date()));
  if (erroPedido) return { erro: erroPedido };

  // Última barreira: se a chegada mudar entre a leitura acima e a gravação
  // (outra aba), o CHECK do banco recusa (cai no ERRO_CHECK do gravarComTrava).
  const erro = await gravarComTrava({
    rota: "action:corrigirPedido",
    obraId,
    compraId,
    campo: "data_pedido",
    novo: data,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}

// --- Valor da compra (Etapa 5) -------------------------------------------------
// Opcional: campo vazio = tirar o valor ("sem valor"). "valorVisto" é o valor
// que a pessoa viu, como o banco devolve ("14200.00"), ou vazio.
export async function definirValorCompra(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const texto = lerTexto(formData, "valor");
  const visto = lerTexto(formData, "valorVisto");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "valor");
  if (bloqueio) return { erro: bloqueio };
  if (visto !== "" && !ehDecimalDoBanco(visto)) return { erro: ERRO_ALTERADA };

  let novo: string | null = null;
  if (texto !== "") {
    const lido = lerValorEmReais(texto, "Informe o valor da compra.");
    if (!lido.ok) return { erro: lido.erro };
    novo = lido.decimal;
  }

  const erro = await gravarComTrava({ rota: "action:definirValorCompra", obraId, compraId, campo: "valor", novo, visto });
  if (erro) return { erro };
  revalidatePath("/financeiro");
  concluir(obraId);
}

// --- Desfazer o pedido (clique errado) ----------------------------------------
export async function desfazerPedido(
  obraId: string,
  compraId: string,
  _estado: EstadoCompra,
  formData: FormData,
): Promise<EstadoCompra> {
  const visto = lerTexto(formData, "pedidoVisto");
  if (!ehUuid(obraId) || !ehUuid(compraId)) return { erro: ERRO_NAO_ENCONTRADA };
  const bloqueio = await conferirEtapa(obraId, formData, "desfazerPedido");
  if (bloqueio) return { erro: bloqueio };
  if (visto === "" || !validarData(visto)) return { erro: ERRO_ALTERADA };

  // Com chegada registrada, a compra ficaria "chegou sem pedido". Recusamos
  // antes de tocar no banco, com uma mensagem que diz o que fazer.
  const supabase = await criarClienteServidor();
  const { data: compra } = await supabase
    .from("compras")
    .select("data_chegada_real")
    .eq("id", compraId)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (!compra) return { erro: ERRO_NAO_ENCONTRADA };
  if (compra.data_chegada_real) return { erro: "Desfaça a chegada antes de desfazer o pedido." };

  const erro = await gravarComTrava({
    rota: "action:desfazerPedido",
    obraId,
    compraId,
    campo: "data_pedido",
    novo: null,
    visto,
  });
  if (erro) return { erro };
  concluir(obraId);
}
