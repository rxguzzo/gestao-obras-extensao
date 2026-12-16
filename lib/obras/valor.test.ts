import { describe, expect, it } from "vitest";
import { converterValor, formatarValor, valorParaCampo } from "./valor";

describe("converterValor", () => {
  it.each([
    ["12.500,00", "12500.00"],
    ["12500", "12500.00"],
    ["12500,5", "12500.50"],
    ["1.000.000,00", "1000000.00"],
    ["12.500", "12500.00"], // ponto sem vírgula = separador de milhar
    ["0", "0.00"],
    ["0,99", "0.99"],
    ["  48.900,00  ", "48900.00"], // espaços nas pontas
    ["007", "7.00"], // zeros à esquerda não atrapalham
    ["9.999.999.999,99", "9999999999.99"], // maior valor de numeric(12,2)
  ])("%s → %s", (entrada, esperado) => {
    expect(converterValor(entrada)).toEqual({ ok: true, decimal: esperado });
  });

  it.each([
    ["", "Informe o valor fechado."],
    ["   ", "Informe o valor fechado."],
    ["-10", "O valor não pode ser negativo."],
    ["-1.000,00", "O valor não pode ser negativo."],
    ["abc", "Valor inválido. Use números, como 12.500,00."],
    ["R$ 10", "Valor inválido. Use números, como 12.500,00."],
    ["12,345", "Use no máximo 2 casas decimais."],
    ["12.5", "Valor inválido. Use vírgula para os centavos."],
    ["1.00.000", "Valor inválido. Use números, como 12.500,00."], // grupo de milhar errado
    ["12,", "Valor inválido. Use números, como 12.500,00."],
    ["1,2,3", "Valor inválido. Use números, como 12.500,00."],
    ["10.000.000.000,00", "O valor máximo é R$ 9.999.999.999,99."],
  ])("%j → erro", (entrada, erro) => {
    expect(converterValor(entrada)).toEqual({ ok: false, erro });
  });
});

describe("formatarValor", () => {
  it.each([
    ["12500.00", "R$ 12.500,00"],
    ["12500.5", "R$ 12.500,50"], // o banco pode devolver sem o zero final
    ["0.00", "R$ 0,00"],
    ["999", "R$ 999,00"],
    ["1000000.00", "R$ 1.000.000,00"],
  ])("%s → %s", (decimal, esperado) => {
    expect(formatarValor(decimal)).toBe(esperado);
  });
});

describe("valorParaCampo", () => {
  it("mesmo formato, sem o R$ (o campo já mostra o prefixo)", () => {
    expect(valorParaCampo("48900.00")).toBe("48.900,00");
  });

  // Ida e volta: o que aparece no campo de edição, se salvo sem mudanças,
  // precisa virar exatamente o mesmo valor no banco.
  it("o valor do campo converte de volta para o mesmo decimal", () => {
    expect(converterValor(valorParaCampo("1234567.89"))).toEqual({ ok: true, decimal: "1234567.89" });
  });
});
