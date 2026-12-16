// Texto da entrega na ficha da obra (Tarefa 6b; desde 09/12, no card escuro
// da aba Dados da obra). Função PURA, com o "hoje" de São Paulo injetado.
// Reaproveita compararComPlanejado (4c-3).
// Import relativo porque o Vitest não conhece o atalho "@/".

import { diasEntre } from "./datas";
import { compararComPlanejado, type Comparacao } from "./realizado";

const dias = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

// Card "Entrega": quanto falta para o contrato, há quanto está atrasada ou,
// se já foi entregue, a comparação com o contrato.
export function resumoDaEntrega(
  obra: { dataEntrega: string; dataEntregaReal: string | null },
  hoje: string,
): Comparacao {
  if (obra.dataEntregaReal) return compararComPlanejado("entrega", obra.dataEntregaReal, obra.dataEntrega);
  const faltam = diasEntre(hoje, obra.dataEntrega);
  if (faltam > 1) return { texto: `faltam ${faltam} dias`, tom: "neutro" };
  if (faltam === 1) return { texto: "falta 1 dia", tom: "neutro" };
  if (faltam === 0) return { texto: "entrega hoje", tom: "warning" };
  return { texto: `atrasada há ${dias(-faltam)}`, tom: "danger" };
}

