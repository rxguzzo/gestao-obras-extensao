import { describe, expect, it } from "vitest";
import { celulaCsv, decimalCsv, montarCsv, type Coluna } from "./csv";

const BOM = "﻿";

describe("celulaCsv: texto", () => {
  it("texto simples sai como está", () => {
    expect(celulaCsv("Ana Lúcia Prado", "texto")).toBe("Ana Lúcia Prado");
  });

  it("acentos e cedilha ficam como estão (o arquivo é UTF-8 com BOM)", () => {
    expect(celulaCsv("Conceição, São José", "texto")).toBe("Conceição, São José");
  });

  it('";" no texto: a célula vai entre aspas', () => {
    expect(celulaCsv("Rua A; casa 2", "texto")).toBe('"Rua A; casa 2"');
  });

  it("aspas no texto: dobradas, e a célula vai entre aspas", () => {
    expect(celulaCsv('Vidro "temperado"', "texto")).toBe('"Vidro ""temperado"""');
  });

  it("quebra de linha (\\n e \\r\\n): a célula vai entre aspas e a quebra fica", () => {
    expect(celulaCsv("linha 1\nlinha 2", "texto")).toBe('"linha 1\nlinha 2"');
    expect(celulaCsv("linha 1\r\nlinha 2", "texto")).toBe('"linha 1\r\nlinha 2"');
  });

  it("vazio e null viram célula vazia", () => {
    expect(celulaCsv("", "texto")).toBe("");
    expect(celulaCsv(null, "texto")).toBe("");
  });

  it.each(["=1+1", "+1234", "-abc", "@SOMA(A1)", "\tcmd", "\rcmd"])(
    "proteção contra fórmula: %j ganha um apóstrofo na frente",
    (texto) => {
      const celula = celulaCsv(texto, "texto");
      // \r também força aspas (é quebra de linha); o apóstrofo vem logo depois delas.
      expect(celula.replace(/^"/, "").startsWith("'")).toBe(true);
    },
  );

  it('fórmula com ";": apóstrofo E aspas', () => {
    expect(celulaCsv('=HYPERLINK("x";"y")', "texto")).toBe('"\'=HYPERLINK(""x"";""y"")"');
  });

  it("um sinal no MEIO do texto não muda nada", () => {
    expect(celulaCsv("Ana - Casa 2", "texto")).toBe("Ana - Casa 2");
  });
});

describe("celulaCsv: número e data", () => {
  it("número negativo sai como número, sem apóstrofo", () => {
    expect(celulaCsv("-1500,00", "numero")).toBe("-1500,00");
  });

  it("número inteiro (prazo em dias)", () => {
    expect(celulaCsv(10, "numero")).toBe("10");
    expect(celulaCsv(0, "numero")).toBe("0");
  });

  it("data dd/mm/aaaa sai como está", () => {
    expect(celulaCsv("05/12/2026", "data")).toBe("05/12/2026");
  });

  it("null em número e data: célula vazia", () => {
    expect(celulaCsv(null, "numero")).toBe("");
    expect(celulaCsv(null, "data")).toBe("");
  });

  it("defesa: algo que não é número numa coluna de número é tratado como texto (com a proteção)", () => {
    expect(celulaCsv("-1+cmd", "numero")).toBe("'-1+cmd");
    expect(celulaCsv("=1", "data")).toBe("'=1");
  });
});

describe("decimalCsv", () => {
  it.each([
    ["12500.00", "12500,00"],
    ["-1500.00", "-1500,00"],
    ["0.5", "0,5"],
    ["100", "100"],
  ])("%s → %s (vírgula decimal, sem milhar e sem R$)", (decimal, esperado) => {
    expect(decimalCsv(decimal)).toBe(esperado);
  });
});

describe("montarCsv", () => {
  const colunas: Coluna[] = [
    { titulo: "Nome", tipo: "texto" },
    { titulo: "Valor fechado", tipo: "numero" },
    { titulo: "Entrega", tipo: "data" },
  ];

  it('começa com o BOM, separa com ";" e termina cada linha com \\r\\n', () => {
    const csv = montarCsv(colunas, [["Ana", "12500,00", "05/12/2026"]]);
    expect(csv).toBe(`${BOM}Nome;Valor fechado;Entrega\r\nAna;12500,00;05/12/2026\r\n`);
  });

  it("sem linhas: só o cabeçalho", () => {
    expect(montarCsv(colunas, [])).toBe(`${BOM}Nome;Valor fechado;Entrega\r\n`);
  });

  it("texto \"-abc\" ganha apóstrofo; o número -1500,00 não", () => {
    const csv = montarCsv(colunas, [["-abc", "-1500,00", null]]);
    expect(csv).toBe(`${BOM}Nome;Valor fechado;Entrega\r\n'-abc;-1500,00;\r\n`);
  });

  it("linha com número de células diferente do cabeçalho é erro de programação", () => {
    expect(() => montarCsv(colunas, [["Ana"]])).toThrow();
  });
});
