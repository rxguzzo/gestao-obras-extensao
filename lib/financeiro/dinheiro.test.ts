import { describe, expect, it } from "vitest";
import {
  centavosDeDecimal,
  ehDecimalDoBanco,
  decimalDeCentavos,
  formatarCentavos,
  lerValorEmReais,
  somarCentavos,
} from "./dinheiro";

describe("centavosDeDecimal (texto do banco → centavos inteiros)", () => {
  it.each([
    ["12500.50", 1250050],
    ["12500.5", 1250050], // o Postgres pode devolver uma casa só
    ["12500", 1250000],
    ["0.01", 1],
    ["0.10", 10],
    ["9999999999.99", 999999999999], // teto de numeric(12,2)
  ])("%s → %d", (decimal, centavos) => {
    expect(centavosDeDecimal(decimal)).toBe(centavos);
  });

  it.each(["", "abc", "12,50", "1.234.56", "1.999", "-"])("recusa %j", (texto) => {
    expect(() => centavosDeDecimal(texto)).toThrow();
  });
});

describe("decimalDeCentavos", () => {
  it.each([
    [1250050, "12500.50"],
    [1, "0.01"],
    [10, "0.10"],
    [0, "0.00"],
    [-495000, "-4950.00"],
  ])("%d → %s", (centavos, decimal) => {
    expect(decimalDeCentavos(centavos)).toBe(decimal);
  });

  it("recusa número que não é inteiro (nunca float)", () => {
    expect(() => decimalDeCentavos(0.5)).toThrow();
  });
});

describe("somarCentavos (sem o erro do float)", () => {
  it("0,10 + 0,20 = 0,30 exato", () => {
    // Em float: 0.1 + 0.2 = 0.30000000000000004.
    expect(somarCentavos([centavosDeDecimal("0.10"), centavosDeDecimal("0.20")])).toBe(30);
  });

  it("mil parcelas de 0,01 somam 10,00", () => {
    expect(decimalDeCentavos(somarCentavos(Array.from({ length: 1000 }, () => centavosDeDecimal("0.01"))))).toBe(
      "10.00",
    );
  });

  it("três terços de 100,00 (33,33 + 33,33 + 33,34) somam 100,00", () => {
    expect(somarCentavos([3333, 3333, 3334])).toBe(10000);
  });

  it("lista vazia = 0", () => {
    expect(somarCentavos([])).toBe(0);
  });
});

describe("formatarCentavos", () => {
  it.each([
    [1250050, "R$ 12.500,50"],
    [1, "R$ 0,01"],
    [0, "R$ 0,00"],
    [12990000, "R$ 129.900,00"],
    [-495000, "-R$ 4.950,00"],
  ])("%d → %s", (centavos, texto) => {
    expect(formatarCentavos(centavos)).toBe(texto);
  });
});

describe("lerValorEmReais (campo do formulário)", () => {
  it("aceita o padrão brasileiro e devolve decimal e centavos", () => {
    expect(lerValorEmReais("12.500,50", "Informe o valor da parcela.")).toEqual({
      ok: true,
      decimal: "12500.50",
      centavos: 1250050,
    });
  });

  it("vazio usa a mensagem do campo", () => {
    expect(lerValorEmReais("  ", "Informe o valor da parcela.")).toEqual({
      ok: false,
      erro: "Informe o valor da parcela.",
    });
  });

  it("zero é recusado", () => {
    expect(lerValorEmReais("0,00", "x")).toEqual({ ok: false, erro: "O valor precisa ser maior que zero." });
  });

  it("ponto como centavos é recusado, como no valor fechado", () => {
    expect(lerValorEmReais("12.5", "x")).toEqual({ ok: false, erro: "Valor inválido. Use vírgula para os centavos." });
  });
});

describe("ehDecimalDoBanco (valor visto das travas)", () => {
  it("aceita o formato do numeric lido como texto", () => {
    expect(ehDecimalDoBanco("14200.00")).toBe(true);
    expect(ehDecimalDoBanco("5")).toBe(true);
  });
  it("recusa vazio, vírgula, sinal e letras", () => {
    expect(ehDecimalDoBanco("")).toBe(false);
    expect(ehDecimalDoBanco("14200,00")).toBe(false);
    expect(ehDecimalDoBanco("-1.00")).toBe(false);
    expect(ehDecimalDoBanco("abc")).toBe(false);
    expect(ehDecimalDoBanco("14d00")).toBe(false);
  });
});
