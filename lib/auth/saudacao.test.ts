import { describe, expect, it } from "vitest";
import { horaEmSaoPaulo, nomeParaExibir, saudacaoDoHorario } from "./saudacao";

describe("nomeParaExibir", () => {
  it("lê o nome do user_metadata", () => {
    expect(nomeParaExibir({ nome: "Carlos" })).toBe("Carlos");
  });

  it("tira espaços das pontas", () => {
    expect(nomeParaExibir({ nome: "  Paula " })).toBe("Paula");
  });

  // O user_metadata pode ser alterado pelo próprio usuário: tratamos como
  // texto qualquer e nunca confiamos no formato.
  it.each([
    ["sem metadata", undefined],
    ["metadata vazio", {}],
    ["nome vazio", { nome: "" }],
    ["nome só com espaços", { nome: "   " }],
    ["nome que não é texto", { nome: 123 }],
    ["metadata que não é objeto", "Carlos"],
  ])("%s → null", (_caso, metadata) => {
    expect(nomeParaExibir(metadata)).toBeNull();
  });

  it("corta nomes muito longos (60 caracteres), para não quebrar a tela", () => {
    expect(nomeParaExibir({ nome: "a".repeat(80) })).toBe("a".repeat(60));
  });
});

describe("saudacaoDoHorario", () => {
  it.each([
    [5, "Bom dia, Paula"],
    [11, "Bom dia, Paula"],
    [12, "Boa tarde, Paula"],
    [17, "Boa tarde, Paula"],
    [18, "Boa noite, Paula"],
    [23, "Boa noite, Paula"],
    [0, "Boa noite, Paula"],
    [4, "Boa noite, Paula"],
  ])("%i h → %s", (hora, esperado) => {
    expect(saudacaoDoHorario(hora, "Paula")).toBe(esperado);
  });

  it("sem nome: só a saudação com exclamação (nunca o e-mail)", () => {
    expect(saudacaoDoHorario(9, null)).toBe("Bom dia!");
    expect(saudacaoDoHorario(20, null)).toBe("Boa noite!");
  });
});

describe("horaEmSaoPaulo", () => {
  // São Paulo é UTC-3 (sem horário de verão desde 2019).
  it("converte o instante para a hora de São Paulo", () => {
    expect(horaEmSaoPaulo(new Date("2026-11-18T14:30:00Z"))).toBe(11);
    expect(horaEmSaoPaulo(new Date("2026-11-18T15:00:00Z"))).toBe(12);
  });

  it("meia-noite é 0 (não 24)", () => {
    expect(horaEmSaoPaulo(new Date("2026-11-18T03:00:00Z"))).toBe(0);
  });

  it("21h no Brasil já é o dia seguinte em UTC: continua 21", () => {
    expect(horaEmSaoPaulo(new Date("2026-11-19T00:00:00Z"))).toBe(21);
  });
});
