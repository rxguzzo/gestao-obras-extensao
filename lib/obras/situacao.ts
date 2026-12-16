// Situação da obra (Tarefa 5a; ver "Situação da obra" no CLAUDE.md).
// Funções PURAS: "hoje" vem de fora (o dia em São Paulo), e os dados vêm
// do banco, lidos pela página. Nada é guardado: a situação muda com o dia.
//
// Comparar "aaaa-mm-dd" como texto = comparar as datas.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { chegadaPrevista } from "../compras/datas";
import { estadoDaCompra } from "../compras/estado";
import { diasEntre, formatarData } from "./datas";
import { numeroEtapa, type Etapa } from "./etapas";
import { compararComPlanejado, type Comparacao } from "./realizado";

export type ObraParaSituacao = {
  etapa: Etapa;
  dataContramarco: string | null;
  dataMedicao: string | null;
  dataInicioProducao: string | null; // planejado
  dataEntrega: string | null; // contrato
  dataInicioProducaoReal: string | null;
  dataEntregaReal: string | null;
};

export type CompraParaSituacao = {
  nomeMaterial: string;
  prazoDias: number;
  dataIniciar: string | null; // a data EFETIVA (ajustada ou calculada)
  pedido: string | null;
  chegada: string | null;
};

export type TipoSituacao = "entregue_no_prazo" | "entregue_com_atraso" | "atrasada" | "em_risco" | "no_prazo";

export type Situacao = {
  tipo: TipoSituacao;
  motivos: string[]; // o mais grave primeiro
  diasParaEntrega: number | null; // contrato − hoje (negativo se passou); null se entregue
  diasDeAtraso: number | null; // só em "entregue_com_atraso"
};

// Etapas que têm data planejada (a instalação não tem: pergunta em aberto).
export type EtapaComData = "contramarco" | "medicao" | "producao" | "entrega";

// "A etapa aconteceu" (Tarefa 5a). Num lugar só: a situação da obra e o
// painel de Início (5b) usam esta mesma regra.
// - contramarco: a obra já está em Medição ou depois;
// - medição: a obra já está em Planejamento e compras ou depois;
// - produção: existe o início realizado (gravado ao entrar em Produção);
// - entrega: existe a entrega realizada (gravada ao entrar em Instalação).
export function etapaAconteceu(
  obra: Pick<ObraParaSituacao, "etapa" | "dataInicioProducaoReal" | "dataEntregaReal">,
  etapa: EtapaComData,
): boolean {
  switch (etapa) {
    case "contramarco":
      return numeroEtapa(obra.etapa) >= numeroEtapa("medicao");
    case "medicao":
      return numeroEtapa(obra.etapa) >= numeroEtapa("planejamento_compras");
    case "producao":
      return obra.dataInicioProducaoReal !== null;
    case "entrega":
      return obra.dataEntregaReal !== null;
  }
}

// "Nenhuma compra cadastrada" (risco da 5a; "Cadastrar compras" no painel):
// a obra já está em Planejamento e compras ou depois e não tem nenhuma compra.
export function faltaCadastrarCompras(etapa: Etapa, compras: readonly unknown[]): boolean {
  return numeroEtapa(etapa) >= numeroEtapa("planejamento_compras") && compras.length === 0;
}

// "2026-11-30" → "30/11".
const diaMes = (data: string) => formatarData(data).slice(0, 5);

// Atrasada: hoje JÁ PASSOU a data planejada (no próprio dia ainda não).
const passou = (data: string | null, hoje: string): data is string => data !== null && data < hoje;

export function situacaoDaObra(obra: ObraParaSituacao, compras: CompraParaSituacao[], hoje: string): Situacao {
  // 1) Entregue: decide pela entrega REALIZADA (Instalação ou Concluída), e
  //    não pela etapa. Depois de entregue, atraso e risco não se aplicam.
  if (etapaAconteceu(obra, "entrega") && obra.dataEntregaReal) {
    const atraso = obra.dataEntrega ? diasEntre(obra.dataEntrega, obra.dataEntregaReal) : 0;
    return {
      tipo: atraso > 0 ? "entregue_com_atraso" : "entregue_no_prazo",
      motivos: [compararComPlanejado("entrega", obra.dataEntregaReal, obra.dataEntrega).texto],
      diasParaEntrega: null,
      diasDeAtraso: atraso > 0 ? atraso : null,
    };
  }

  // 2) Atrasos de etapa, do mais grave para o menos grave: a data planejada
  //    já passou e a etapa ainda não aconteceu (ver etapaAconteceu). A entrega
  //    não precisa conferir: se tivesse acontecido, já teria saído no item 1.
  const atrasos: string[] = [];
  //    Entrega do contrato vencida: o texto diz HÁ QUANTO TEMPO (é o atraso
  //    mais grave; a data do contrato continua no card escuro da ficha).
  if (passou(obra.dataEntrega, hoje)) {
    const n = diasEntre(obra.dataEntrega, hoje);
    atrasos.push(`Entrega vencida há ${n === 1 ? "1 dia" : `${n} dias`}`);
  }
  if (!etapaAconteceu(obra, "producao") && passou(obra.dataInicioProducao, hoje)) {
    atrasos.push(`Produção atrasada (prevista ${diaMes(obra.dataInicioProducao)})`);
  }
  if (!etapaAconteceu(obra, "medicao") && passou(obra.dataMedicao, hoje)) {
    atrasos.push(`Medição atrasada (prevista ${diaMes(obra.dataMedicao)})`);
  }
  if (!etapaAconteceu(obra, "contramarco") && passou(obra.dataContramarco, hoje)) {
    atrasos.push(`Contramarco atrasado (previsto ${diaMes(obra.dataContramarco)})`);
  }

  // 3) Riscos: compras atrasadas ou esquecidas (mais antiga primeiro) e
  //    obra em Planejamento ou depois sem nenhuma compra.
  //    O nome do material vai como cadastrado, e o adjetivo concorda com
  //    "chegada"/"pedido" (não depende do gênero do material).
  const chegadas: { data: string; texto: string }[] = [];
  const pedidos: { data: string; texto: string }[] = [];
  for (const compra of compras) {
    const estado = estadoDaCompra(compra, compra.prazoDias, compra.dataIniciar, hoje, obra.etapa);
    const prevista = chegadaPrevista(compra.pedido, compra.prazoDias);
    if (estado === "chegada_atrasada" && prevista) {
      chegadas.push({ data: prevista, texto: `Chegada de ${compra.nomeMaterial} atrasada (prevista ${diaMes(prevista)})` });
    }
    if (estado === "pedido_esquecido" && compra.dataIniciar) {
      pedidos.push({
        data: compra.dataIniciar,
        texto: `Pedido de ${compra.nomeMaterial} esquecido (era ${diaMes(compra.dataIniciar)})`,
      });
    }
  }
  const maisAntigaPrimeiro = (a: { data: string }, b: { data: string }) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
  const riscos = [...chegadas.sort(maisAntigaPrimeiro), ...pedidos.sort(maisAntigaPrimeiro)].map((item) => item.texto);
  if (faltaCadastrarCompras(obra.etapa, compras)) riscos.push("Nenhuma compra cadastrada");

  // 4) Prioridade: atrasada > em risco > no prazo. Numa obra atrasada, os
  //    riscos aparecem depois dos atrasos (a edição mostra a lista toda).
  return {
    tipo: atrasos.length > 0 ? "atrasada" : riscos.length > 0 ? "em_risco" : "no_prazo",
    motivos: [...atrasos, ...riscos],
    diasParaEntrega: obra.dataEntrega ? diasEntre(hoje, obra.dataEntrega) : null,
    diasDeAtraso: null,
  };
}

// entregaVencida: a obra está atrasada PORQUE a entrega do contrato venceu
// (e ainda não foi entregue). As telas mostram o detalhe em vermelho e as
// listas a põem no topo. Não é um estado novo: o selo continua "Atrasada".
export type TextoSituacao = { rotulo: string; detalhe: string | null; tom: Comparacao["tom"]; entregaVencida: boolean };

// Entrega do contrato vencida: só existe numa obra "atrasada" (a entregue sai
// antes, no item 1 de situacaoDaObra) com a entrega antes de hoje, ou seja,
// diasParaEntrega negativo. No próprio dia (0) ainda não venceu.
export function entregaVencida(situacao: Situacao): boolean {
  return situacao.tipo === "atrasada" && situacao.diasParaEntrega !== null && situacao.diasParaEntrega < 0;
}

const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

// O que o selo mostra (rótulo + cor) e a linha de baixo (o primeiro motivo,
// ou quanto falta para a entrega). Sempre texto + cor.
export function textoDaSituacao(situacao: Situacao): TextoSituacao {
  return { ...rotuloEDetalhe(situacao), entregaVencida: entregaVencida(situacao) };
}

function rotuloEDetalhe(situacao: Situacao): Omit<TextoSituacao, "entregaVencida"> {
  const primeiro = situacao.motivos[0] ?? null;
  switch (situacao.tipo) {
    case "entregue_no_prazo":
      return { rotulo: "Entregue no prazo", detalhe: primeiro, tom: "success" };
    case "entregue_com_atraso":
      return { rotulo: `Entregue com atraso (${dias(situacao.diasDeAtraso ?? 0)})`, detalhe: primeiro, tom: "danger" };
    case "atrasada":
      return { rotulo: "Atrasada", detalhe: primeiro, tom: "danger" };
    case "em_risco":
      return { rotulo: "Em risco", detalhe: primeiro, tom: "warning" };
    case "no_prazo": {
      const n = situacao.diasParaEntrega;
      const detalhe =
        n === null ? null : n === 0 ? "Entrega hoje" : n === 1 ? "Falta 1 dia para a entrega" : `Faltam ${n} dias para a entrega`;
      return { rotulo: "No prazo", detalhe, tom: "success" };
    }
  }
}
