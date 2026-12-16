import { describe, expect, it } from "vitest";
import { formatarTelefone, normalizarTelefone } from "./telefone";

describe("normalizarTelefone", () => {
  it("vazio vira null (telefone é opcional)", () => {
    expect(normalizarTelefone("")).toEqual({ ok: true, digitos: null });
  });

  it("só espaços também vira null", () => {
    expect(normalizarTelefone("   ")).toEqual({ ok: true, digitos: null });
  });

  it("celular com máscara: guarda só os dígitos", () => {
    expect(normalizarTelefone("(11) 99999-9999")).toEqual({ ok: true, digitos: "11999999999" });
  });

  it("fixo com espaços: guarda só os dígitos", () => {
    expect(normalizarTelefone(" 11 3333 3333 ")).toEqual({ ok: true, digitos: "1133333333" });
  });

  it("11 dígitos sem máscara é válido", () => {
    expect(normalizarTelefone("11999999999")).toEqual({ ok: true, digitos: "11999999999" });
  });

  it("9 dígitos (sem DDD) é inválido", () => {
    expect(normalizarTelefone("999999999")).toEqual({ ok: false });
  });

  it("12 dígitos é inválido", () => {
    expect(normalizarTelefone("011999999999")).toEqual({ ok: false });
  });

  // Caso de borda: sem dígitos sobra vazio, mas a pessoa digitou algo.
  // Isso é erro de digitação, não "sem telefone".
  it("texto sem dígitos é inválido (não vira null)", () => {
    expect(normalizarTelefone("abc")).toEqual({ ok: false });
  });
});

describe("formatarTelefone", () => {
  it("celular: (11) 99999-9999", () => {
    expect(formatarTelefone("11999999999")).toBe("(11) 99999-9999");
  });

  it("fixo: (11) 3333-3333", () => {
    expect(formatarTelefone("1133333333")).toBe("(11) 3333-3333");
  });

  it("tamanho inesperado: devolve como está, sem quebrar a tela", () => {
    expect(formatarTelefone("123")).toBe("123");
  });
});

describe("normalizarTelefone: DDD e celular", () => {
  // DDD válido vai de 11 a 99 (não existe DDD começando com 0, nem o 10).
  it.each(["(00) 3333-3333", "(10) 99999-9999", "(01) 3333-3333"])("%s → DDD inválido", (texto) => {
    expect(normalizarTelefone(texto)).toEqual({ ok: false });
  });

  it.each([
    ["(11) 3333-3333", "1133333333"],
    ["(99) 99999-9999", "99999999999"],
  ])("%s → válido (limites do DDD)", (texto, digitos) => {
    expect(normalizarTelefone(texto)).toEqual({ ok: true, digitos });
  });

  // Celular (11 dígitos) sempre começa com 9 depois do DDD.
  it("11 dígitos sem o 9 depois do DDD → inválido", () => {
    expect(normalizarTelefone("(11) 39999-9999")).toEqual({ ok: false });
  });

  it("fixo de 10 dígitos continua válido", () => {
    expect(normalizarTelefone("(11) 3333-3333")).toEqual({ ok: true, digitos: "1133333333" });
  });
});
