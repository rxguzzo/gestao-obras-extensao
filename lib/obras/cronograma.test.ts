import { describe, expect, it } from "vitest";
import { alinharRotulo, montarCronograma, type CompraParaCronograma, type ObraParaCronograma } from "./cronograma";

const HOJE = "2026-11-14"; // sábado

// Obra em Planejamento: contramarco 28/10 e medição 10/11 já aconteceram.
function obra(extra: Partial<ObraParaCronograma> = {}): ObraParaCronograma {
  return {
    etapa: "planejamento_compras",
    dataContramarco: "2026-10-28",
    dataMedicao: "2026-11-10",
    dataInicioProducao: "2026-11-30",
    dataEntrega: "2026-12-15",
    dataInicioProducaoReal: null,
    dataEntregaReal: null,
    ...extra,
  };
}

const compra = (extra: Partial<CompraParaCronograma> = {}): CompraParaCronograma => ({
  nomeMaterial: "Vidro",
  prazoDias: 10,
  dataIniciar: "2026-11-20",
  pedido: null,
  chegada: null,
  ...extra,
});

describe("montarCronograma: período e régua", () => {
  it("começa na segunda-feira da menor data e termina 3 dias depois da maior", () => {
    const c = montarCronograma(obra(), [], HOJE);
    // 28/10/2026 é quarta: a régua começa na segunda, 26/10.
    expect(c.inicio).toBe("2026-10-26");
    // A maior data é a entrega (15/12): +3 dias de folga para o losango.
    expect(c.fim).toBe("2026-12-18");
  });

  it("marcações semanais (segundas-feiras) com a posição em % da largura", () => {
    const c = montarCronograma(obra(), [], HOJE);
    expect(c.marcas.map((m) => m.data)).toEqual([
      "2026-10-26",
      "2026-11-02",
      "2026-11-09",
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
      "2026-12-07",
      "2026-12-14",
    ]);
    // 53 dias no total (26/10 a 18/12): 02/11 está a 7/53 da largura.
    expect(c.marcas[0].pos).toBe(0);
    expect(c.marcas[1].pos).toBeCloseTo((7 / 53) * 100, 5);
  });

  it("mais de 12 semanas no período: marcações a cada 2 semanas", () => {
    const c = montarCronograma(obra({ dataEntrega: "2027-02-15" }), [], HOJE);
    const datas = c.marcas.map((m) => m.data);
    expect(datas.slice(0, 3)).toEqual(["2026-10-26", "2026-11-09", "2026-11-23"]);
  });

  it("exatamente 12 semanas (84 dias) ainda é semanal", () => {
    // De 26/10 (segunda) até 18/01: 84 dias.
    const c = montarCronograma(obra({ dataEntrega: "2027-01-15" }), [], HOJE);
    expect(c.fim).toBe("2027-01-18");
    expect(c.marcas[1].data).toBe("2026-11-02");
  });

  it("período com semanas inteiras: a marcação que cairia exatamente no fim (100%) não entra", () => {
    // 26/10 (segunda) até 21/12 = 56 dias: 21/12 seria uma segunda em 100%,
    // e a linha dela passaria da borda da caixa (rolagem horizontal).
    const c = montarCronograma(obra({ dataEntrega: "2026-12-18" }), [], HOJE);
    expect(c.fim).toBe("2026-12-21");
    expect(c.marcas.at(-1)?.data).toBe("2026-12-14");
    expect(c.marcas.every((m) => m.pos < 100)).toBe(true);
  });

  it("hoje fora do período das datas da obra: o período cresce para mostrar a linha \"Hoje\"", () => {
    const c = montarCronograma(obra(), [], "2027-01-10");
    expect(c.fim).toBe("2027-01-13");
    expect(c.hoje.data).toBe("2027-01-10");
  });

  it("linha Hoje com a posição", () => {
    const c = montarCronograma(obra(), [], HOJE);
    expect(c.hoje.pos).toBeCloseTo((19 / 53) * 100, 5); // 26/10 → 14/11 = 19 dias
  });

  it("obra só com a entrega (sem contramarco, medição e produção): começa na segunda de hoje", () => {
    const c = montarCronograma(
      obra({ etapa: "contramarco", dataContramarco: null, dataMedicao: null, dataInicioProducao: null }),
      [],
      HOJE,
    );
    expect(c.inicio).toBe("2026-11-09");
    expect(c.marcos).toEqual([]);
    expect(c.producao).toBeNull();
  });
});

describe("montarCronograma: marcos, produção e entrega", () => {
  it("contramarco e medição como marcos, com \"aconteceu\" pela etapa", () => {
    const c = montarCronograma(obra({ etapa: "medicao" }), [], HOJE);
    expect(c.marcos.map((m) => [m.tipo, m.data, m.aconteceu])).toEqual([
      ["contramarco", "2026-10-28", true],
      ["medicao", "2026-11-10", false],
    ]);
  });

  it("produção: do início PLANEJADO até a entrega do contrato", () => {
    const c = montarCronograma(obra(), [], HOJE);
    expect(c.producao).toMatchObject({ inicio: "2026-11-30", fim: "2026-12-15", inicioReal: false });
    expect(c.producao!.esquerda).toBeCloseTo((35 / 53) * 100, 5);
    expect(c.producao!.largura).toBeCloseTo((15 / 53) * 100, 5);
  });

  it("produção começada e obra entregue: usa as datas realizadas", () => {
    const c = montarCronograma(
      obra({ etapa: "instalacao", dataInicioProducaoReal: "2026-11-28", dataEntregaReal: "2026-12-12" }),
      [],
      HOJE,
    );
    expect(c.producao).toMatchObject({ inicio: "2026-11-28", fim: "2026-12-12", inicioReal: true });
    expect(c.entrega).toMatchObject({ contrato: "2026-12-15", realizada: "2026-12-12" });
  });
});

describe("montarCronograma: compras", () => {
  it("sem pedido: da data de iniciar até iniciar + prazo, \"previsto\"", () => {
    const c = montarCronograma(obra(), [compra()], HOJE);
    expect(c.compras[0]).toMatchObject({
      material: "Vidro",
      estado: "a_pedir",
      tom: "previsto",
      inicio: "2026-11-20",
      fim: "2026-11-30",
      chegou: false,
    });
  });

  it("com pedido: a chegada prevista é pedido + prazo", () => {
    const c = montarCronograma(obra(), [compra({ dataIniciar: "2026-11-12", pedido: "2026-11-13", prazoDias: 7 })], HOJE);
    expect(c.compras[0]).toMatchObject({ estado: "a_caminho", tom: "previsto", inicio: "2026-11-12", fim: "2026-11-20" });
  });

  it("chegou: até a chegada real, \"chegou\"", () => {
    const c = montarCronograma(
      obra(),
      [compra({ nomeMaterial: "Acessórios", dataIniciar: "2026-11-08", pedido: "2026-11-08", chegada: "2026-11-11", prazoDias: 3 })],
      HOJE,
    );
    expect(c.compras[0]).toMatchObject({ tom: "chegou", inicio: "2026-11-08", fim: "2026-11-11", chegou: true });
  });

  it("pedido esquecido e chegada atrasada: \"atencao\"", () => {
    const c = montarCronograma(
      obra(),
      [
        compra({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-12", prazoDias: 7 }),
        compra({ nomeMaterial: "PVC", dataIniciar: "2026-11-01", pedido: "2026-11-01", prazoDias: 5 }),
      ],
      HOJE,
    );
    expect(c.compras.map((x) => [x.material, x.estado, x.tom])).toEqual([
      ["PVC", "chegada_atrasada", "atencao"],
      ["Alumínio", "pedido_esquecido", "atencao"],
    ]);
  });

  it("pedido feito ANTES da data de iniciar: a barra começa no pedido", () => {
    const c = montarCronograma(obra(), [compra({ dataIniciar: "2026-11-20", pedido: "2026-11-05", prazoDias: 10 })], HOJE);
    expect(c.compras[0]).toMatchObject({ inicio: "2026-11-05", fim: "2026-11-15" });
  });

  it("compra sem data (sem início da produção e sem ajuste): fica na lista, sem barra", () => {
    const c = montarCronograma(obra({ dataInicioProducao: null }), [compra({ dataIniciar: null })], HOJE);
    expect(c.compras[0]).toMatchObject({ material: "Vidro", inicio: null, fim: null, esquerda: null, largura: null });
  });

  it("as datas das compras entram no período", () => {
    const c = montarCronograma(obra(), [compra({ dataIniciar: "2026-10-01", pedido: "2026-10-01", chegada: "2026-10-05" })], HOJE);
    expect(c.inicio).toBe("2026-09-28");
  });

  it("ordem: pela data de início da barra; sem data por último", () => {
    const c = montarCronograma(
      obra(),
      [
        compra({ nomeMaterial: "Vidro", dataIniciar: "2026-11-20" }),
        compra({ nomeMaterial: "Sem data", dataIniciar: null }),
        compra({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-15" }),
      ],
      HOJE,
    );
    expect(c.compras.map((x) => x.material)).toEqual(["Alumínio", "Vidro", "Sem data"]);
  });

  it("barra: esquerda e largura em %", () => {
    const c = montarCronograma(obra(), [compra()], HOJE);
    expect(c.compras[0].esquerda).toBeCloseTo((25 / 53) * 100, 5); // 26/10 → 20/11
    expect(c.compras[0].largura).toBeCloseTo((10 / 53) * 100, 5);
  });
});

// Rótulos do cronograma não podem passar das bordas da caixa (senão
// aparece uma rolagem horizontal). Posição e largura em % da área do tempo.
describe("alinharRotulo", () => {
  it("régua (preferido: começa na marca): no meio e no começo fica à esquerda", () => {
    expect(alinharRotulo(0, 6, "esquerda")).toBe("esquerda");
    expect(alinharRotulo(50, 6, "esquerda")).toBe("esquerda");
    expect(alinharRotulo(94, 6, "esquerda")).toBe("esquerda"); // termina exatamente na borda
  });

  it("régua perto do fim: passaria da borda direita → termina na marca", () => {
    expect(alinharRotulo(96, 6, "esquerda")).toBe("direita");
    expect(alinharRotulo(100, 6, "esquerda")).toBe("direita");
  });

  it("centralizado (Hoje, datas dos losangos): no meio continua centralizado", () => {
    expect(alinharRotulo(50, 14, "centro")).toBe("centro");
  });

  it("centralizado perto do começo → começa na marca; perto do fim → termina na marca", () => {
    expect(alinharRotulo(3, 14, "centro")).toBe("esquerda");
    expect(alinharRotulo(95, 14, "centro")).toBe("direita");
    expect(alinharRotulo(7, 14, "centro")).toBe("centro"); // cabe exatamente
  });
});

