import { describe, expect, it } from "vitest";
import { calcularDataIniciar, chegadaPrevista, chegariaDepoisDoInicio, ordenarCompras } from "./datas";

describe("calcularDataIniciar", () => {
  it("sem início da produção e sem ajuste → null", () => {
    expect(calcularDataIniciar(null, 10, null)).toBeNull();
  });

  it("calcula: início da produção − prazo", () => {
    expect(calcularDataIniciar("2026-12-20", 10, null)).toBe("2026-12-10");
  });

  it("a data ajustada vence o cálculo", () => {
    expect(calcularDataIniciar("2026-12-20", 10, "2026-12-01")).toBe("2026-12-01");
  });

  it("a data ajustada vale mesmo sem início da produção", () => {
    expect(calcularDataIniciar(null, 10, "2026-12-01")).toBe("2026-12-01");
  });

  it("prazo 0 (pronta entrega): o próprio dia do início", () => {
    expect(calcularDataIniciar("2026-12-20", 0, null)).toBe("2026-12-20");
  });

  it("virada de mês", () => {
    expect(calcularDataIniciar("2026-12-05", 10, null)).toBe("2026-11-25");
  });

  it("virada de ano: 2027-01-05 − 10 = 2026-12-26", () => {
    expect(calcularDataIniciar("2027-01-05", 10, null)).toBe("2026-12-26");
  });

  it("ano bissexto: 2028-03-01 − 1 = 2028-02-29", () => {
    expect(calcularDataIniciar("2028-03-01", 1, null)).toBe("2028-02-29");
  });

  it("ano comum: 2027-03-01 − 1 = 2027-02-28", () => {
    expect(calcularDataIniciar("2027-03-01", 1, null)).toBe("2027-02-28");
  });

  // Prazo máximo (365): passa de um ano para o outro sem perder dia.
  it("prazo de 365 dias", () => {
    expect(calcularDataIniciar("2027-06-15", 365, null)).toBe("2026-06-15");
  });
});

describe("ordenarCompras", () => {
  it("pela data de iniciar; sem data por último; empate pelo nome do material", () => {
    const compras = [
      { nomeMaterial: "Vidro", dataIniciar: null },
      { nomeMaterial: "Alumínio", dataIniciar: "2026-12-13" },
      { nomeMaterial: "Acessórios", dataIniciar: null },
      { nomeMaterial: "Vedação", dataIniciar: "2026-12-10" },
      { nomeMaterial: "Borracha", dataIniciar: "2026-12-13" },
    ];
    expect(ordenarCompras(compras).map((c) => c.nomeMaterial)).toEqual([
      "Vedação",
      "Alumínio",
      "Borracha",
      "Acessórios",
      "Vidro",
    ]);
  });

  it("não altera a lista original", () => {
    const compras = [
      { nomeMaterial: "B", dataIniciar: "2026-12-02" },
      { nomeMaterial: "A", dataIniciar: "2026-12-01" },
    ];
    ordenarCompras(compras);
    expect(compras[0].nomeMaterial).toBe("B");
  });
});

describe("chegariaDepoisDoInicio", () => {
  // Aviso (não bloqueia): a chegada PREVISTA passa do início da produção.
  // Previsão: com pedido, pedido + prazo; sem pedido, data ajustada + prazo.
  // Nunca avisa se o material já chegou, sem pedido e sem ajuste, ou sem início.
  const compra = (extra: Partial<Parameters<typeof chegariaDepoisDoInicio>[0]>) => ({
    ajustada: null,
    pedido: null,
    chegada: null,
    prazoDias: 10,
    inicio: "2026-12-10",
    ...extra,
  });

  // Os 7 casos de antes (sem pedido e sem chegada): continuam iguais.
  it("sem ajuste → false (o cálculo automático nunca chega tarde)", () => {
    expect(chegariaDepoisDoInicio(compra({}))).toBe(false);
  });

  it("sem início da produção → false (não há com o que comparar)", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-01", inicio: null }))).toBe(false);
  });

  it("chega um dia antes do início → false", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-01", inicio: "2026-12-12" }))).toBe(false);
  });

  it("chega no dia do início → false", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-01", inicio: "2026-12-11" }))).toBe(false);
  });

  it("chega um dia depois do início → true", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-01", inicio: "2026-12-10" }))).toBe(true);
  });

  it("pronta entrega (prazo 0) no próprio dia do início → false", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-10", prazoDias: 0, inicio: "2026-12-10" }))).toBe(false);
  });

  it("virada de mês: 25/11 + 10 = 05/12, depois de 04/12 → true", () => {
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-11-25", inicio: "2026-12-04" }))).toBe(true);
  });

  // Casos novos: a chegada real e o pedido.
  it("já chegou → false, mesmo com um ajuste que estouraria (01/12 + 10 = 11/12 > 05/12)", () => {
    expect(
      chegariaDepoisDoInicio(compra({ ajustada: "2026-12-01", chegada: "2026-12-04", pedido: "2026-12-01", inicio: "2026-12-05" })),
    ).toBe(false);
  });

  it("com pedido: pedido + prazo um dia depois do início → true", () => {
    expect(chegariaDepoisDoInicio(compra({ pedido: "2026-12-01", inicio: "2026-12-10" }))).toBe(true);
  });

  it("com pedido: pedido + prazo no dia do início → false", () => {
    expect(chegariaDepoisDoInicio(compra({ pedido: "2026-12-01", inicio: "2026-12-11" }))).toBe(false);
  });

  it("pedido feito antes da data ajustada, chegando a tempo → false (o pedido vence o ajuste)", () => {
    // Pelo ajuste: 05/12 + 10 = 15/12 (estouraria). Pelo pedido: 28/11 + 10 = 08/12.
    expect(chegariaDepoisDoInicio(compra({ ajustada: "2026-12-05", pedido: "2026-11-28", inicio: "2026-12-10" }))).toBe(false);
  });

  it("pedido sem ajuste chegando tarde → true (05/12 + 10 = 15/12 > 10/12)", () => {
    expect(chegariaDepoisDoInicio(compra({ pedido: "2026-12-05", inicio: "2026-12-10" }))).toBe(true);
  });

  it("virada de mês com pedido: 25/11 + 10 = 05/12, depois de 04/12 → true", () => {
    expect(chegariaDepoisDoInicio(compra({ pedido: "2026-11-25", inicio: "2026-12-04" }))).toBe(true);
  });
});

describe("chegadaPrevista", () => {
  it("pedido + prazo, atravessando o mês", () => {
    expect(chegadaPrevista("2026-11-25", 10)).toBe("2026-12-05");
  });

  it("sem pedido → null", () => {
    expect(chegadaPrevista(null, 10)).toBeNull();
  });
});
