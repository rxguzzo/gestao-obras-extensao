// Regras de etapa da obra (Tarefa 4c-2). Funções PURAS: recebem os dados e o
// "hoje" (sempre o dia em São Paulo, lido pela action/página) e devolvem a
// decisão. Quem chama é o servidor, sempre com os dados lidos do BANCO.
//
// Comparar "aaaa-mm-dd" como texto = comparar as datas.

import { formatarData } from "./datas";
import { antesDoPlanejamento, numeroEtapa, proximaEtapa, type Etapa } from "./etapas";

export type ObraParaRegras = {
  etapa: Etapa;
  dataContramarco: string | null;
  dataMedicao: string | null;
  dataInicioProducao: string | null;
  dataEntrega: string | null;
};

export type CompraParaRegras = { nomeMaterial: string; chegada: string | null };

export type ResultadoAvanco = { ok: boolean; faltando: string[] };

// "2026-11-30" → "30/11" (dia e mês bastam nas mensagens curtas).
const diaMes = (data: string) => formatarData(data).slice(0, 5);

// O que precisa estar cumprido para SAIR da etapa atual e ir para a próxima.
//
// Tarefa 4c-3: as datas de início da produção e de entrega são o PLANEJADO
// (a entrega é o contrato). A produção e a entrega podem acontecer antes, e
// o que aconteceu de fato é gravado à parte (lib/obras/realizado.ts) no
// próprio avanço. Por isso, para entrar em Produção, Entrega e Instalação,
// não comparamos mais o planejado com "hoje".
export function podeAvancar(obra: ObraParaRegras, compras: CompraParaRegras[], hoje: string): ResultadoAvanco {
  const faltando: string[] = [];
  const { dataContramarco, dataMedicao, dataInicioProducao, dataEntrega } = obra;

  switch (obra.etapa) {
    case "contramarco": // → Medição
      if (!dataContramarco) faltando.push("Data do contramarco");
      else if (dataContramarco > hoje) {
        faltando.push(`O contramarco ainda não aconteceu (está marcado para ${diaMes(dataContramarco)}).`);
      }
      break;

    case "medicao": // → Planejamento e compras
      if (!dataMedicao) faltando.push("Data da medição");
      else if (dataMedicao > hoje) {
        faltando.push(`A medição ainda não aconteceu (está marcada para ${diaMes(dataMedicao)}).`);
      }
      if (!dataInicioProducao) faltando.push("Data de início da produção");
      if (!dataEntrega) faltando.push("Data de entrega");
      break;

    case "planejamento_compras": // → Produção
      if (compras.length === 0) faltando.push("Nenhuma compra cadastrada");
      // Sem artigo ("do"/"da"): o nome do material é livre e o gênero erraria.
      for (const compra of compras) {
        if (!compra.chegada) faltando.push(`Chegada: ${compra.nomeMaterial}`);
      }
      // O planejado continua necessário: é a base do cálculo das compras.
      if (!dataInicioProducao) faltando.push("Data de início da produção");
      break;

    case "producao": // → Entrega: sem exigência (o início realizado já foi gravado)
    case "entrega": // → Instalação: sem exigência (pode entregar antes do contrato)
    case "instalacao": // → Concluída: sem exigência
      break;

    case "concluida":
      faltando.push("Esta obra já está concluída.");
      break;
  }

  return { ok: faltando.length === 0, faltando };
}

export type ResultadoIrPara = { ok: true } | { ok: false; etapaBloqueada: Etapa; faltando: string[] };

// Corrigir etapa: para trás (ou para a mesma) é livre; para frente, cada
// etapa do caminho precisa estar cumprida (não dá para pular). Devolve a
// primeira etapa que não dá para alcançar e o que falta para chegar nela.
export function podeIrPara(
  obra: ObraParaRegras,
  compras: CompraParaRegras[],
  hoje: string,
  destino: Etapa,
): ResultadoIrPara {
  let atual: Etapa | null = obra.etapa;
  while (atual && numeroEtapa(atual) < numeroEtapa(destino)) {
    const resultado = podeAvancar({ ...obra, etapa: atual }, compras, hoje);
    const proxima: Etapa | null = proximaEtapa(atual);
    if (!resultado.ok && proxima) return { ok: false, etapaBloqueada: proxima, faltando: resultado.faltando };
    atual = proxima;
  }
  return { ok: true };
}

export type DatasDaObra = Omit<ObraParaRegras, "etapa">;
export type ErrosCoerencia = Partial<Record<keyof DatasDaObra, string>>;

const SUFIXO = "Para mudar isso, volte a etapa pelo Corrigir etapa.";

// Depois de avançar, o que "já aconteceu" não pode ser desfeito pelo
// formulário da obra (só voltando a etapa). Erros por campo.
export function verificarCoerencia(etapa: Etapa, datas: DatasDaObra, hoje: string): ErrosCoerencia {
  const erros: ErrosCoerencia = {};
  const posicao = numeroEtapa(etapa);

  // Já saiu do contramarco: ele aconteceu (data preenchida e não futura).
  if (posicao > numeroEtapa("contramarco")) {
    if (!datas.dataContramarco) erros.dataContramarco = `O contramarco já aconteceu: a data não pode ficar vazia. ${SUFIXO}`;
    else if (datas.dataContramarco > hoje) {
      erros.dataContramarco = `O contramarco já aconteceu: a data não pode ficar no futuro. ${SUFIXO}`;
    }
  }

  // Já saiu da medição: o mesmo para a data da medição.
  if (posicao > numeroEtapa("medicao")) {
    if (!datas.dataMedicao) erros.dataMedicao = `A medição já aconteceu: a data não pode ficar vazia. ${SUFIXO}`;
    else if (datas.dataMedicao > hoje) {
      erros.dataMedicao = `A medição já aconteceu: a data não pode ficar no futuro. ${SUFIXO}`;
    }
  }

  // Em Planejamento ou depois: início e entrega definidos (podem mudar, não sumir).
  if (posicao >= numeroEtapa("planejamento_compras")) {
    const mensagem = `A obra já está em planejamento: a data não pode ficar vazia. ${SUFIXO}`;
    if (!datas.dataInicioProducao) erros.dataInicioProducao = mensagem;
    if (!datas.dataEntrega) erros.dataEntrega = mensagem;
  }

  return erros;
}

export const MENSAGEM_CONCLUIDA = "Obra concluída: para alterar, reabra pelo Corrigir etapa.";

export type AcaoCompra =
  | "adicionar"
  | "ajustar"
  | "voltarAoCalculo"
  | "pedido"
  | "corrigirPedido"
  | "desfazerPedido"
  | "chegada"
  | "desfazerChegada"
  | "valor"; // Etapa 5: valor da compra (livre em qualquer etapa)

export const MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO = "O pedido só pode ser feito a partir de Planejamento e compras.";

// A tela usa para decidir se mostra o "Pedido feito" (o servidor recusa
// de novo, pelo podeAlterarCompra). Obra concluída: nada muda.
export function pedidoLiberado(etapa: Etapa): boolean {
  return etapa !== "concluida" && !antesDoPlanejamento(etapa);
}

// O que pode ser feito nas compras, conforme a etapa da obra.
// null = pode; senão, a mensagem para a pessoa.
export function podeAlterarCompra(etapa: Etapa, acao: AcaoCompra): string | null {
  // Decisão de projeto (08/12/2026): o valor da compra fica livre também com
  // a obra concluída, como as parcelas (a nota costuma chegar depois). Não
  // mexe em datas nem em etapas, só no custo e no lucro sobre o material.
  if (acao === "valor") return null;
  if (etapa === "concluida") return MENSAGEM_CONCLUIDA;
  // Tarefa 6b: antes de Planejamento e compras a compra pode ser CADASTRADA
  // (e a data ajustada), mas o pedido ainda não. Só "fazer" e "corrigir" o
  // pedido são recusados: uma compra que JÁ tem pedido de antes desta regra
  // continua como está (pode ter a chegada registrada ou o pedido desfeito).
  if ((acao === "pedido" || acao === "corrigirPedido") && !pedidoLiberado(etapa)) {
    return MENSAGEM_PEDIDO_ANTES_DO_PLANEJAMENTO;
  }
  // Em Produção ou depois, o material já foi usado: desfazer pedido ou
  // chegada deixaria a obra incoerente.
  if (numeroEtapa(etapa) >= numeroEtapa("producao") && (acao === "desfazerPedido" || acao === "desfazerChegada")) {
    return `Obra já em produção: não dá para desfazer o pedido nem a chegada. ${SUFIXO}`;
  }
  return null;
}

// Obra em Produção ou depois (para o aviso ao adicionar compra).
export function emProducaoOuDepois(etapa: Etapa): boolean {
  return numeroEtapa(etapa) >= numeroEtapa("producao");
}
