import { describe, expect, it } from "vitest";
import { validarParcela, validarRecebimento } from "./validacao";

const HOJE = "2026-12-08";

describe("validarParcela", () => {
  it("valor e vencimento certos", () => {
    expect(validarParcela({ valor: "16.200,00", vencimento: "2027-01-10" })).toEqual({
      ok: true,
      dados: { valor: "16200.00", vencimento: "2027-01-10" },
    });
  });

  it("vencimento no passado é aceito (parcela lançada depois)", () => {
    expect(validarParcela({ valor: "10", vencimento: "2026-11-01" }).ok).toBe(true);
  });

  it("erros por campo", () => {
    expect(validarParcela({ valor: "", vencimento: "" })).toEqual({
      ok: false,
      erros: { valor: "Informe o valor da parcela.", vencimento: "Informe o vencimento." },
    });
    expect(validarParcela({ valor: "0", vencimento: "2026-02-30" })).toEqual({
      ok: false,
      erros: { valor: "O valor precisa ser maior que zero.", vencimento: "Data inválida." },
    });
    expect(validarParcela({ valor: "10", vencimento: "2019-12-31" })).toEqual({
      ok: false,
      erros: { vencimento: "Use uma data entre 2020 e 2100." },
    });
  });
});

describe("validarRecebimento (hoje injetado)", () => {
  it("hoje e antes valem", () => {
    expect(validarRecebimento(HOJE, HOJE)).toBeNull();
    expect(validarRecebimento("2026-11-30", HOJE)).toBeNull();
  });
  it("no futuro não", () => {
    expect(validarRecebimento("2026-12-09", HOJE)).toBe("O recebimento não pode ser no futuro.");
  });
  it("data inválida ou fora do período", () => {
    expect(validarRecebimento("", HOJE)).toBe("Informe uma data válida.");
    expect(validarRecebimento("2019-01-01", HOJE)).toBe("Use uma data entre 2020 e 2100.");
  });
});
