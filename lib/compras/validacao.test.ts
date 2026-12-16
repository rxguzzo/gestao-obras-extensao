import { describe, expect, it } from "vitest";
import { validarChegada, validarPedido } from "./validacao";

const HOJE = "2026-11-16";

// validarPedido(data, chegada, hoje): "chegada" é a data de chegada que está
// no BANCO (null quando o material ainda não chegou).
describe("validarPedido", () => {
  it("hoje é aceito", () => {
    expect(validarPedido("2026-11-16", null, HOJE)).toBeNull();
  });

  it("data inválida → erro", () => {
    expect(validarPedido("2026-02-30", null, HOJE)).toBe("Informe uma data válida.");
  });

  it("fora de 2020–2100 → erro", () => {
    expect(validarPedido("2019-12-31", null, HOJE)).toBe("Use uma data entre 2020 e 2100.");
  });

  it("amanhã → não pode ser no futuro", () => {
    expect(validarPedido("2026-11-17", null, HOJE)).toBe("A data do pedido não pode ser no futuro.");
  });

  // Com chegada registrada, o pedido não pode passar dela. Antes, só o CHECK
  // do banco pegava este caso, com uma mensagem genérica ("a compra mudou").
  it("depois da chegada → erro", () => {
    expect(validarPedido("2026-11-16", "2026-11-15", HOJE)).toBe("O pedido não pode ser depois da chegada.");
  });

  it("no mesmo dia da chegada é aceito", () => {
    expect(validarPedido("2026-11-15", "2026-11-15", HOJE)).toBeNull();
  });

  it("antes da chegada é aceito", () => {
    expect(validarPedido("2026-11-14", "2026-11-15", HOJE)).toBeNull();
  });
});

describe("validarChegada", () => {
  it("sem pedido → precisa registrar o pedido antes", () => {
    expect(validarChegada("2026-11-16", null, HOJE)).toBe("Registre o pedido antes da chegada.");
  });

  it("antes do pedido → erro", () => {
    expect(validarChegada("2026-11-10", "2026-11-12", HOJE)).toBe("A chegada não pode ser antes do pedido.");
  });

  it("no mesmo dia do pedido é aceita", () => {
    expect(validarChegada("2026-11-12", "2026-11-12", HOJE)).toBeNull();
  });

  it("amanhã → não pode ser no futuro", () => {
    expect(validarChegada("2026-11-17", "2026-11-12", HOJE)).toBe("A data de chegada não pode ser no futuro.");
  });

  it("data inválida → erro", () => {
    expect(validarChegada("abc", "2026-11-12", HOJE)).toBe("Informe uma data válida.");
  });

  it("fora de 2020–2100 → erro", () => {
    expect(validarChegada("2101-01-01", "2026-11-12", HOJE)).toBe("Use uma data entre 2020 e 2100.");
  });
});
