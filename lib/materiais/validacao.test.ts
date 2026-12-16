import { describe, expect, it } from "vitest";
import { validarMaterial } from "./validacao";

describe("validarMaterial", () => {
  it("dados válidos: devolve nome limpo e prazo como número", () => {
    expect(validarMaterial({ nome: "  Vidro  ", prazo: " 10 " })).toEqual({
      ok: true,
      dados: { nome: "Vidro", prazo_dias: 10 },
    });
  });

  it.each([
    ["0", 0],
    ["365", 365],
    ["007", 7], // zeros à esquerda não atrapalham
  ])("prazo %j é aceito", (prazo, esperado) => {
    const r = validarMaterial({ nome: "Vidro", prazo });
    expect(r.ok && r.dados.prazo_dias).toBe(esperado);
  });

  it.each([
    ["", "Informe o prazo em dias."],
    ["   ", "Informe o prazo em dias."],
    ["366", "Use um número inteiro de dias, de 0 a 365."],
    ["-1", "Use um número inteiro de dias, de 0 a 365."],
    ["2,5", "Use um número inteiro de dias, de 0 a 365."],
    ["2.5", "Use um número inteiro de dias, de 0 a 365."],
    ["abc", "Use um número inteiro de dias, de 0 a 365."],
    ["1e2", "Use um número inteiro de dias, de 0 a 365."], // Number("1e2") seria 100
  ])("prazo %j → erro", (prazo, erro) => {
    expect(validarMaterial({ nome: "Vidro", prazo })).toEqual({ ok: false, erros: { prazo: erro } });
  });

  it("nome vazio → erro", () => {
    expect(validarMaterial({ nome: "   ", prazo: "10" })).toEqual({
      ok: false,
      erros: { nome: "Informe o nome do material." },
    });
  });

  it("nome com 60 caracteres é aceito", () => {
    expect(validarMaterial({ nome: "a".repeat(60), prazo: "10" }).ok).toBe(true);
  });

  it("nome com 61 caracteres → erro", () => {
    expect(validarMaterial({ nome: "a".repeat(61), prazo: "10" })).toEqual({
      ok: false,
      erros: { nome: "O nome pode ter no máximo 60 caracteres." },
    });
  });

  it("os dois erros de uma vez", () => {
    expect(validarMaterial({ nome: "", prazo: "" })).toEqual({
      ok: false,
      erros: { nome: "Informe o nome do material.", prazo: "Informe o prazo em dias." },
    });
  });
});

describe("validarMaterial: nome de uma linha", () => {
  it("nome com tabulação → erro", () => {
    expect(validarMaterial({ nome: "Vidro\ttemperado", prazo: "10" })).toEqual({
      ok: false,
      erros: { nome: "Use apenas uma linha, sem caracteres especiais de controle." },
    });
  });
});
