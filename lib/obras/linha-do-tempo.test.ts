import { describe, expect, it } from "vitest";
import { linhaDoTempo } from "./linha-do-tempo";
import type { Etapa } from "./etapas";

const HOJE = "2026-12-08";

type Extra = Partial<{
  etapa: Etapa;
  dataContramarco: string | null;
  dataMedicao: string | null;
  dataInicioProducao: string | null;
  dataEntrega: string;
  dataInicioProducaoReal: string | null;
  dataEntregaReal: string | null;
}>;
const obra = (extra: Extra = {}) => ({
  etapa: "planejamento_compras" as Etapa,
  dataContramarco: "2026-11-08",
  dataMedicao: "2026-11-20",
  dataInicioProducao: "2026-12-10",
  dataEntrega: "2026-12-28",
  dataInicioProducaoReal: null,
  dataEntregaReal: null,
  ...extra,
});

describe("linhaDoTempo", () => {
  it("os 4 marcos em ordem, com o que aconteceu, a próxima data e o contrato", () => {
    const { marcos } = linhaDoTempo(obra(), HOJE);
    expect(marcos.map((m) => m.tipo)).toEqual(["contramarco", "medicao", "producao", "entrega"]);
    expect(marcos.map((m) => m.estado)).toEqual(["aconteceu", "aconteceu", "proxima", "contrato"]);
    expect(marcos.map((m) => m.texto)).toEqual(["Concluído", "Concluída", "em 2 dias", "contrato · em 20 dias"]);
    expect(marcos[2]).toMatchObject({ rotulo: "Início da produção", data: "2026-12-10", tom: "neutro" });
  });

  it("posições iguais entre os marcos; o Hoje entre as datas vizinhas, proporcional", () => {
    const { marcos, hoje } = linhaDoTempo(obra(), HOJE);
    expect(marcos.map((m) => m.pos)).toEqual([0, 100 / 3, 200 / 3, 100]);
    // 20/11 → 10/12 são 20 dias; hoje (08/12) está a 18 deles.
    expect(hoje.pos).toBeCloseTo(100 / 3 + (100 / 3) * (18 / 20));
    expect(hoje.data).toBe(HOJE);
  });

  it("Hoje antes da primeira data fica no começo; depois da última, no fim", () => {
    expect(linhaDoTempo(obra(), "2026-10-01").hoje.pos).toBe(0);
    expect(linhaDoTempo(obra({ etapa: "instalacao", dataInicioProducaoReal: "2026-12-10", dataEntregaReal: "2026-12-20" }), "2027-01-05").hoje.pos).toBe(100);
  });

  it("etapa vencida que não aconteceu: atrasada, em danger (contramarco no masculino)", () => {
    const { marcos } = linhaDoTempo(obra({ etapa: "contramarco" }), HOJE);
    expect(marcos[0]).toMatchObject({ estado: "atrasada", texto: "atrasado há 30 dias", tom: "danger" });
    expect(marcos[1]).toMatchObject({ estado: "atrasada", texto: "atrasada há 18 dias", tom: "danger" });
    // A primeira que ainda não aconteceu e não venceu é a próxima.
    expect(marcos[2].estado).toBe("proxima");
  });

  it("hoje e amanhã", () => {
    expect(linhaDoTempo(obra({ dataInicioProducao: HOJE }), HOJE).marcos[2]).toMatchObject({ texto: "hoje", tom: "warning" });
    expect(linhaDoTempo(obra({ dataInicioProducao: "2026-12-09" }), HOJE).marcos[2].texto).toBe("amanhã");
  });

  it("sem data planejada: 'Sem data', sem posição própria no cálculo do Hoje", () => {
    const { marcos, hoje } = linhaDoTempo(obra({ etapa: "medicao", dataMedicao: null, dataInicioProducao: null }), HOJE);
    expect(marcos[1]).toMatchObject({ estado: "sem_data", texto: "Sem data", data: null });
    expect(marcos[2]).toMatchObject({ estado: "sem_data", data: null });
    // Hoje entre o contramarco (08/11, pos 0) e a entrega (28/12, pos 100): 30 de 50 dias.
    expect(hoje.pos).toBeCloseTo(60);
  });

  it("produção que começou: a data REAL, com a comparação com o planejado (mesma regra da 4c-3)", () => {
    const { marcos } = linhaDoTempo(obra({ etapa: "producao", dataInicioProducaoReal: "2026-12-07" }), HOJE);
    expect(marcos[2]).toMatchObject({
      estado: "aconteceu",
      data: "2026-12-07",
      texto: "Começou · 3 dias antes do planejado",
      tom: "success",
    });
    expect(marcos[3].estado).toBe("contrato");
  });

  it("entregue: a data real, 'Entregue' com a comparação com o contrato", () => {
    const { marcos } = linhaDoTempo(
      obra({ etapa: "instalacao", dataInicioProducaoReal: "2026-12-10", dataEntregaReal: "2026-12-30" }),
      "2027-01-02",
    );
    expect(marcos[3]).toMatchObject({ estado: "aconteceu", data: "2026-12-30", texto: "Entregue · 2 dias depois do prazo", tom: "danger" });
  });

  it("entrega do contrato vencida e não entregue: atrasada", () => {
    const { marcos } = linhaDoTempo(obra({ etapa: "producao", dataInicioProducaoReal: "2026-12-10" }), "2027-01-02");
    expect(marcos[3]).toMatchObject({ estado: "atrasada", texto: "contrato · atrasada há 5 dias", tom: "danger" });
  });
});
