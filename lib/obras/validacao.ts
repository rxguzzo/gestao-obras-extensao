// Import relativo (e não "@/lib/uuid") porque o Vitest não conhece o atalho "@/".
import { ERRO_UMA_LINHA, temCaractereDeControle } from "../texto";
import { ehUuid } from "../uuid";
import { dataNoPeriodo, ERRO_PERIODO, validarData } from "./datas";
import { converterValor } from "./valor";

// Validação do cadastro/edição de obra. Roda no SERVIDOR (nas actions).
// Os mesmos limites estão repetidos como CHECK no banco (migration).
// A etapa NÃO passa por aqui: ela muda só pelas actions próprias (Tarefa 3b).

export const LIMITE_ENDERECO = 200;

// O que chega do formulário (tudo texto, nomes iguais aos dos campos).
export type EntradaObra = {
  clienteId: string;
  endereco: string;
  valor: string;
  dataContramarco: string;
  dataMedicao: string;
  dataInicioProducao: string;
  dataEntrega: string;
};

// O que vai para o banco (nomes iguais aos das colunas).
export type DadosObra = {
  cliente_id: string;
  endereco: string;
  valor_fechado: string;
  data_contramarco: string | null;
  data_medicao: string | null;
  data_inicio_producao: string | null;
  data_entrega: string; // obrigatória: é o compromisso do contrato
};

export type ErrosObra = Partial<Record<keyof EntradaObra, string>>;
export type ResultadoValidacaoObra = { ok: true; dados: DadosObra } | { ok: false; erros: ErrosObra };

// As 4 datas NA ORDEM em que precisam acontecer:
// contramarco ≤ medição ≤ início da produção ≤ entrega.
const CAMPOS_DATA = ["dataContramarco", "dataMedicao", "dataInicioProducao", "dataEntrega"] as const;
type CampoData = (typeof CAMPOS_DATA)[number];

// Pedaços das mensagens de ordem: "<sujeito> não pode ser antes <referência>."
const SUJEITO: Record<CampoData, string> = {
  dataContramarco: "O contramarco",
  dataMedicao: "A medição",
  dataInicioProducao: "O início da produção",
  dataEntrega: "A entrega",
};
const REFERENCIA: Record<CampoData, string> = {
  dataContramarco: "do contramarco",
  dataMedicao: "da medição",
  dataInicioProducao: "do início da produção",
  dataEntrega: "da entrega",
};

export function validarObra(entrada: EntradaObra): ResultadoValidacaoObra {
  const erros: ErrosObra = {};

  const clienteId = entrada.clienteId.trim();
  if (!ehUuid(clienteId)) erros.clienteId = "Escolha o cliente.";

  const endereco = entrada.endereco.trim();
  if (endereco === "") erros.endereco = "Informe o endereço da obra.";
  else if (endereco.length > LIMITE_ENDERECO) {
    erros.endereco = `O endereço pode ter no máximo ${LIMITE_ENDERECO} caracteres.`;
  } else if (temCaractereDeControle(endereco)) {
    erros.endereco = ERRO_UMA_LINHA;
  }

  const valor = converterValor(entrada.valor);
  if (!valor.ok) erros.valor = valor.erro;
  // converterValor já deixa "0", "0,00" e "000" como "0.00".
  else if (valor.decimal === "0.00") erros.valor = "O valor fechado precisa ser maior que zero.";

  // Datas: vazio vira null; preenchido precisa existir de verdade.
  // A entrega é a exceção: obrigatória (conferida logo abaixo).
  const datas: Record<CampoData, string | null> = {
    dataContramarco: null,
    dataMedicao: null,
    dataInicioProducao: null,
    dataEntrega: null,
  };
  for (const campo of CAMPOS_DATA) {
    const texto = entrada[campo].trim();
    if (texto === "") continue;
    if (!validarData(texto)) erros[campo] = "Data inválida.";
    else if (!dataNoPeriodo(texto)) erros[campo] = ERRO_PERIODO;
    else datas[campo] = texto;
  }

  // A entrega é obrigatória: é a data combinada com o cliente no contrato,
  // e toda obra entra no sistema com o orçamento já fechado.
  if (entrada.dataEntrega.trim() === "") erros.dataEntrega = "Informe a data de entrega.";

  // Ordem das datas. Cada data é comparada com a ANTERIOR que estiver
  // preenchida (ex.: sem medição, o início da produção é comparado com o
  // contramarco). O erro aparece no campo que está fora de ordem.
  // Comparar "aaaa-mm-dd" como texto funciona: ano, depois mês, depois dia,
  // sempre com o mesmo número de dígitos, então a ordem alfabética é a ordem
  // das datas. Assim não precisamos de new Date().
  let anterior: CampoData | null = null;
  for (const campo of CAMPOS_DATA) {
    const data = datas[campo];
    if (!data) continue;
    const dataAnterior = anterior ? datas[anterior] : null;
    if (anterior && dataAnterior && data < dataAnterior && !erros[campo]) {
      erros[campo] = `${SUJEITO[campo]} não pode ser antes ${REFERENCIA[anterior]}.`;
    }
    anterior = campo;
  }

  // "!datas.dataEntrega" já está coberto pelos erros acima; repetir aqui
  // permite ao TypeScript saber que, daqui para baixo, ela é um texto.
  if (Object.keys(erros).length > 0 || !valor.ok || !datas.dataEntrega) return { ok: false, erros };

  return {
    ok: true,
    dados: {
      cliente_id: clienteId,
      endereco,
      valor_fechado: valor.decimal,
      data_contramarco: datas.dataContramarco,
      data_medicao: datas.dataMedicao,
      data_inicio_producao: datas.dataInicioProducao,
      data_entrega: datas.dataEntrega,
    },
  };
}
