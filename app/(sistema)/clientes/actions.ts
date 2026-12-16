"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ehUuid } from "@/lib/uuid";
import { validarCliente, type EntradaCliente, type ErrosCliente } from "@/lib/clientes/validacao";
import { log } from "@/lib/log";
import { msDesde, obterRequestId } from "@/lib/requisicao";
import { criarClienteServidor } from "@/lib/supabase/server";

// O que as actions devolvem para o formulário quando algo dá errado.
// "valores" devolve o que a pessoa digitou, para os campos não ficarem vazios.
export type EstadoFormularioCliente = {
  erros: ErrosCliente;
  erroGeral: string | null;
  valores: EntradaCliente;
};

const ERRO_SALVAR = "Não foi possível salvar o cliente. Tente de novo em instantes.";
const ERRO_NAO_ENCONTRADO = "Cliente não encontrado.";

// FormData.get devolve string, arquivo ou null; aqui só aceitamos texto.
function lerTexto(formData: FormData, campo: keyof EntradaCliente): string {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor : "";
}

function lerEntrada(formData: FormData): EntradaCliente {
  return {
    nome: lerTexto(formData, "nome"),
    telefone: lerTexto(formData, "telefone"),
    observacoes: lerTexto(formData, "observacoes"),
  };
}

// Nos logs entram só: request ID, rota, duração, id do cliente (um UUID que
// não identifica ninguém) e código técnico de erro. Nunca nome, telefone ou
// observações.

export async function criarCliente(
  _estadoAnterior: EstadoFormularioCliente,
  formData: FormData,
): Promise<EstadoFormularioCliente> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:criarCliente";
  const valores = lerEntrada(formData);

  const validacao = validarCliente(valores);
  if (!validacao.ok) {
    log.warn("cadastro de cliente recusado: dados inválidos", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores };
  }

  try {
    const supabase = await criarClienteServidor();
    const { data, error } = await supabase.from("clientes").insert(validacao.dados).select("id").single();

    if (error) {
      log.error("falha ao cadastrar cliente", { requestId, rota, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: ERRO_SALVAR, valores };
    }
    log.info("cliente cadastrado", { requestId, rota, clienteId: data.id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao cadastrar cliente", { requestId, rota, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores };
  }

  // Descarta a versão guardada da lista, para ela já aparecer com o cliente novo.
  revalidatePath("/clientes");
  // Fora do try/catch: redirect() funciona "lançando" um aviso para o Next.js.
  redirect("/clientes?salvo=1");
}

// O id chega pelo .bind() feito na página de edição. Mesmo assim ele passa
// pelo navegador e pode ser alterado, por isso é conferido aqui no servidor.
export async function atualizarCliente(
  id: string,
  _estadoAnterior: EstadoFormularioCliente,
  formData: FormData,
): Promise<EstadoFormularioCliente> {
  const inicio = performance.now();
  const requestId = await obterRequestId();
  const rota = "action:atualizarCliente";
  const valores = lerEntrada(formData);

  if (!ehUuid(id)) {
    log.warn("edição de cliente recusada: id inválido", { requestId, rota, duracaoMs: msDesde(inicio) });
    return { erros: {}, erroGeral: ERRO_NAO_ENCONTRADO, valores };
  }

  const validacao = validarCliente(valores);
  if (!validacao.ok) {
    log.warn("edição de cliente recusada: dados inválidos", { requestId, rota, clienteId: id, duracaoMs: msDesde(inicio) });
    return { erros: validacao.erros, erroGeral: null, valores };
  }

  try {
    const supabase = await criarClienteServidor();
    // .select("id") faz o banco devolver as linhas que foram alteradas.
    // Um id inexistente (ou uma linha bloqueada pelo RLS) altera 0 linhas
    // SEM dar erro; só olhando o retorno dá para perceber isso.
    const { data, error } = await supabase.from("clientes").update(validacao.dados).eq("id", id).select("id");

    if (error) {
      log.error("falha ao editar cliente", { requestId, rota, clienteId: id, codigo: error.code, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: ERRO_SALVAR, valores };
    }
    if (data.length === 0) {
      log.warn("edição de cliente não alterou nenhuma linha", { requestId, rota, clienteId: id, duracaoMs: msDesde(inicio) });
      return { erros: {}, erroGeral: ERRO_NAO_ENCONTRADO, valores };
    }
    log.info("cliente editado", { requestId, rota, clienteId: id, duracaoMs: msDesde(inicio) });
  } catch (erro) {
    log.error("falha inesperada ao editar cliente", { requestId, rota, clienteId: id, duracaoMs: msDesde(inicio), erro });
    return { erros: {}, erroGeral: ERRO_SALVAR, valores };
  }

  revalidatePath("/clientes");
  redirect("/clientes?salvo=1");
}
