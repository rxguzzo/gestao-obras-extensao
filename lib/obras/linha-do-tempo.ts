// Linha do tempo da aba "Dados da obra" (mockup docs/mockups/ficha/01 e 03):
// Contramarco, Medição técnica, Início da produção e Entrega, com o "Hoje".
// Função PURA, com o "hoje" de São Paulo injetado. Reaproveita as regras que
// já existem: etapaAconteceu (5a) e compararComPlanejado (4c-3). Nada novo.
// Import relativo porque o Vitest não conhece o atalho "@/".

import { diasEntre } from "./datas";
import { compararComPlanejado, type Comparacao } from "./realizado";
import { etapaAconteceu, type EtapaComData, type ObraParaSituacao } from "./situacao";

export type EstadoMarco = "aconteceu" | "atrasada" | "proxima" | "futura" | "contrato" | "sem_data";

export type Marco = {
  tipo: EtapaComData;
  rotulo: string;
  data: string | null; // a REAL quando existe (produção, entrega); senão, a planejada
  estado: EstadoMarco;
  texto: string; // "Concluído", "em 2 dias", "atrasada há 3 dias"... (texto + cor, nunca só cor)
  tom: Comparacao["tom"];
  pos: number; // % da largura (desktop): os marcos ficam a distâncias iguais
};

export type LinhaDoTempo = { marcos: Marco[]; hoje: { data: string; pos: number } };

type ObraDaLinha = Pick<
  ObraParaSituacao,
  "etapa" | "dataContramarco" | "dataMedicao" | "dataInicioProducao" | "dataEntrega" | "dataInicioProducaoReal" | "dataEntregaReal"
>;

const ROTULO: Record<EtapaComData, string> = {
  contramarco: "Contramarco",
  medicao: "Medição técnica",
  producao: "Início da produção",
  entrega: "Entrega",
};

const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

// "(3 dias antes do planejado)" → "3 dias antes do planejado": o mesmo texto
// da 4c-3, sem o começo ("Produção começou em 07/12"), que a linha já mostra.
const semComeco = (c: Comparacao) => c.texto.replace(/^.*\((.*)\)$/, "$1");

export function linhaDoTempo(obra: ObraDaLinha, hoje: string): LinhaDoTempo {
  const tipos: EtapaComData[] = ["contramarco", "medicao", "producao", "entrega"];
  let jaTemProxima = false;

  const marcos = tipos.map((tipo, i): Marco => {
    const pos = (i * 100) / (tipos.length - 1);
    const base = { tipo, rotulo: ROTULO[tipo], pos };
    const planejada =
      tipo === "contramarco"
        ? obra.dataContramarco
        : tipo === "medicao"
          ? obra.dataMedicao
          : tipo === "producao"
            ? obra.dataInicioProducao
            : obra.dataEntrega;

    if (etapaAconteceu(obra, tipo)) {
      if (tipo === "producao" && obra.dataInicioProducaoReal) {
        const c = compararComPlanejado("producao", obra.dataInicioProducaoReal, obra.dataInicioProducao);
        const texto = obra.dataInicioProducao ? `Começou · ${semComeco(c)}` : "Começou";
        return { ...base, data: obra.dataInicioProducaoReal, estado: "aconteceu", texto, tom: c.tom === "neutro" ? "success" : c.tom };
      }
      if (tipo === "entrega" && obra.dataEntregaReal) {
        const c = compararComPlanejado("entrega", obra.dataEntregaReal, obra.dataEntrega);
        return { ...base, data: obra.dataEntregaReal, estado: "aconteceu", texto: `Entregue · ${semComeco(c)}`, tom: c.tom };
      }
      // Contramarco e medição não têm data realizada: fica a planejada.
      return { ...base, data: planejada, estado: "aconteceu", texto: tipo === "contramarco" ? "Concluído" : "Concluída", tom: "success" };
    }

    if (!planejada) return { ...base, data: null, estado: "sem_data", texto: "Sem data", tom: "neutro" };

    const prefixo = tipo === "entrega" ? "contrato · " : "";
    const faltam = diasEntre(hoje, planejada);
    if (faltam < 0) {
      // No próprio dia ainda não é atraso (a mesma regra da situação da obra).
      const atrasado = tipo === "contramarco" ? "atrasado" : "atrasada";
      return { ...base, data: planejada, estado: "atrasada", texto: `${prefixo}${atrasado} há ${dias(-faltam)}`, tom: "danger" };
    }
    const quando = faltam === 0 ? "hoje" : faltam === 1 ? "amanhã" : `em ${faltam} dias`;
    // A entrega é sempre o compromisso do contrato (grafite); das outras, a
    // primeira que ainda vai acontecer é a "próxima data" (contorno bronze).
    const estado: EstadoMarco = tipo === "entrega" ? "contrato" : jaTemProxima ? "futura" : "proxima";
    if (estado === "proxima") jaTemProxima = true;
    return { ...base, data: planejada, estado, texto: `${prefixo}${quando}`, tom: faltam === 0 ? "warning" : "neutro" };
  });

  return { marcos, hoje: { data: hoje, pos: posicaoDeHoje(marcos, hoje) } };
}

// O "Hoje" fica entre os dois marcos com data que o cercam, na proporção dos
// dias (os marcos estão a distâncias iguais, as datas não). Antes do
// primeiro, no começo; depois do último, no fim. Marcos sem data não contam.
function posicaoDeHoje(marcos: Marco[], hoje: string): number {
  const comData = marcos.filter((m): m is Marco & { data: string } => m.data !== null);
  if (comData.length === 0) return 0;
  if (hoje <= comData[0].data) return comData[0].pos;
  const ultimo = comData[comData.length - 1];
  if (hoje >= ultimo.data) return ultimo.pos;
  for (let i = 0; i < comData.length - 1; i++) {
    const a = comData[i];
    const b = comData[i + 1];
    if (hoje >= a.data && hoje <= b.data) {
      const total = diasEntre(a.data, b.data);
      return total === 0 ? a.pos : a.pos + (b.pos - a.pos) * (diasEntre(a.data, hoje) / total);
    }
  }
  return ultimo.pos;
}
