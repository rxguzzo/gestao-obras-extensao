// Planejado × realizado (Tarefa 4c-3). Funções PURAS, com "hoje" injetado.
//
// O planejado (data_inicio_producao, data_entrega) é o compromisso: a entrega
// é o contrato, e o início é a base do cálculo das compras. Ele nunca muda
// sozinho. O realizado (data_inicio_producao_real, data_entrega_real) é o que
// aconteceu de fato, gravado no avanço de etapa e corrigível no formulário.
//
// Import relativo porque o Vitest não conhece o atalho "@/".

import { dataNoPeriodo, diasEntre, ERRO_PERIODO, formatarData, validarData } from "./datas";
import { numeroEtapa, type Etapa } from "./etapas";

export type DatasRealizadas = {
  dataInicioProducaoReal: string | null;
  dataEntregaReal: string | null;
};

// A partir de qual etapa cada data realizada existe. O CHECK da migration
// repete esta regra (existe ⇔ etapa nesta ou depois).
const POSICAO_PRODUCAO = numeroEtapa("producao");
const POSICAO_INSTALACAO = numeroEtapa("instalacao");

// O que gravar JUNTO com a nova etapa (Avançar e Corrigir), no mesmo update:
// - entrar em Produção (ou passar por ela): início realizado = hoje, se vazio;
// - entrar em Instalação (ou passar por ela): entrega realizada = hoje, se vazia;
// - voltar para antes delas: a data das etapas desfeitas é limpa.
// Uma data já registrada nunca é sobrescrita ao ir para frente.
export function datasRealizadasAoMudar(
  destino: Etapa,
  atuais: DatasRealizadas,
  hoje: string,
): DatasRealizadas {
  const posicao = numeroEtapa(destino);
  return {
    dataInicioProducaoReal: posicao >= POSICAO_PRODUCAO ? (atuais.dataInicioProducaoReal ?? hoje) : null,
    dataEntregaReal: posicao >= POSICAO_INSTALACAO ? (atuais.dataEntregaReal ?? hoje) : null,
  };
}

export type ColunasRealizadas = { data_inicio_producao_real?: string | null; data_entrega_real?: string | null };

// O update da etapa leva só as datas realizadas que MUDARAM. Motivo: a obra
// é lida antes de gravar; se outra aba corrigiu o início realizado nesse
// meio-tempo (mesma etapa, então a trava da etapa não pega), regravar o
// valor lido desfaria a correção. Mandando só o que muda, isso não acontece.
export function colunasQueMudaram(atuais: DatasRealizadas, novas: DatasRealizadas): ColunasRealizadas {
  const colunas: ColunasRealizadas = {};
  if (novas.dataInicioProducaoReal !== atuais.dataInicioProducaoReal) {
    colunas.data_inicio_producao_real = novas.dataInicioProducaoReal;
  }
  if (novas.dataEntregaReal !== atuais.dataEntregaReal) colunas.data_entrega_real = novas.dataEntregaReal;
  return colunas;
}

export type EntradaRealizadas = { dataInicioProducaoReal: string; dataEntregaReal: string };
export type ErrosRealizadas = Partial<Record<keyof EntradaRealizadas, string>>;
export type ResultadoRealizadas =
  | { ok: true; dados: { data_inicio_producao_real: string | null; data_entrega_real: string | null } }
  | { ok: false; erros: ErrosRealizadas };

const SUFIXO = "Para mudar isso, volte a etapa pelo Corrigir etapa.";

// Leitura de uma data realizada do formulário: vazia, inválida ou fora do período.
function lerData(texto: string, mensagemVazia: string, hoje: string): { data: string } | { erro: string } {
  const valor = texto.trim();
  if (valor === "") return { erro: mensagemVazia };
  if (!validarData(valor)) return { erro: "Data inválida." };
  if (!dataNoPeriodo(valor)) return { erro: ERRO_PERIODO };
  // Realizado = já aconteceu. (Um CHECK não pode depender de "hoje": só servidor.)
  if (valor > hoje) return { erro: "A data não pode ser no futuro." };
  return { data: valor };
}

// Formulário da obra: as datas realizadas só valem na etapa em que existem
// (julgada pela etapa vista, que o atualizarObra trava no update). Antes
// disso, o que vier do navegador é ignorado e fica null.
export function validarDatasRealizadas(
  entrada: EntradaRealizadas,
  etapa: Etapa,
  medicao: string | null,
  hoje: string,
): ResultadoRealizadas {
  const erros: ErrosRealizadas = {};
  const posicao = numeroEtapa(etapa);
  let inicio: string | null = null;
  let entrega: string | null = null;

  if (posicao >= POSICAO_PRODUCAO) {
    const lido = lerData(entrada.dataInicioProducaoReal, `A produção já começou: a data não pode ficar vazia. ${SUFIXO}`, hoje);
    if ("erro" in lido) erros.dataInicioProducaoReal = lido.erro;
    else if (medicao && lido.data < medicao) {
      erros.dataInicioProducaoReal = "O início da produção não pode ser antes da medição.";
    } else inicio = lido.data;
  }

  if (posicao >= POSICAO_INSTALACAO) {
    const lido = lerData(entrada.dataEntregaReal, `A obra já foi entregue: a data não pode ficar vazia. ${SUFIXO}`, hoje);
    if ("erro" in lido) erros.dataEntregaReal = lido.erro;
    else if (inicio && lido.data < inicio) {
      erros.dataEntregaReal = "A entrega não pode ser antes do início da produção.";
    } else entrega = lido.data;
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros };
  return { ok: true, dados: { data_inicio_producao_real: inicio, data_entrega_real: entrega } };
}

// Tom = a cor do DESIGN.md. "neutro" quando não há planejado para comparar.
export type Comparacao = { texto: string; tom: "success" | "warning" | "danger" | "neutro" };

const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

// "Produção começou em 28/11 (2 dias antes do planejado)",
// "Entregue em 13/12 (no prazo)" etc. Sempre texto + cor (nunca só cor).
// Produção atrasada é warning (o contrato ainda pode ser cumprido);
// entrega depois do prazo é danger (o contrato não foi cumprido).
export function compararComPlanejado(
  tipo: "producao" | "entrega",
  realizado: string,
  planejado: string | null,
): Comparacao {
  const inicioTexto = tipo === "producao" ? "Produção começou em" : "Entregue em";
  const base = `${inicioTexto} ${formatarData(realizado).slice(0, 5)}`;
  if (!planejado) return { texto: base, tom: "neutro" };

  const diferenca = diasEntre(planejado, realizado); // > 0 = depois do planejado
  const referencia = tipo === "producao" ? "do planejado" : "do prazo";

  if (diferenca === 0) {
    return { texto: `${base} (${tipo === "producao" ? "no dia planejado" : "no prazo"})`, tom: "success" };
  }
  if (diferenca < 0) return { texto: `${base} (${dias(-diferenca)} antes ${referencia})`, tom: "success" };
  return {
    texto: `${base} (${dias(diferenca)} depois ${referencia})`,
    tom: tipo === "producao" ? "warning" : "danger",
  };
}
