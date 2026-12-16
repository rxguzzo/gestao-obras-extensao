import { describe, expect, it } from "vitest";
import { REQUISITOS_SENHA, validarSenha } from "./senha";

// Regra do CLAUDE.md (backlog da Etapa 1, item 3): mínimo de 12 caracteres,
// com maiúsculas, minúsculas, números e símbolos.

const BOA = "Obras#2027okay";

describe("validarSenha", () => {
  it("senha que cumpre tudo e confere → ok", () => {
    expect(validarSenha(BOA, BOA)).toEqual({ ok: true });
  });

  it("11 caracteres → falta o tamanho", () => {
    const r = validarSenha("Ab1#5678901", "Ab1#5678901");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.faltando).toEqual(["tamanho"]);
  });

  it("exatamente 12 caracteres → ok", () => {
    expect(validarSenha("Ab1#56789012", "Ab1#56789012")).toEqual({ ok: true });
  });

  it("sem maiúscula, minúscula, número e símbolo → lista tudo, na ordem", () => {
    const r = validarSenha("xxxxxxxxxxxx", "xxxxxxxxxxxx");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.faltando).toEqual(["maiuscula", "numero", "simbolo"]);
  });

  it("acento e espaço contam como símbolo", () => {
    expect(validarSenha("Atenção 2027x", "Atenção 2027x")).toEqual({ ok: true });
  });

  it("letra acentuada maiúscula conta como maiúscula", () => {
    expect(validarSenha("ÉÉÉÉ#2027xyz", "ÉÉÉÉ#2027xyz")).toEqual({ ok: true });
  });

  it("mais de 72 caracteres → recusada (limite do Supabase)", () => {
    const longa = "Aa1#" + "x".repeat(69);
    const r = validarSenha(longa, longa);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toBe("Use no máximo 72 caracteres.");
  });

  it("confirmação diferente → erro próprio", () => {
    const r = validarSenha(BOA, BOA + "x");
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.faltando).toEqual([]);
      expect(r.erro).toBe("As duas senhas não são iguais.");
    }
  });

  it("senha fraca → erro diz o que falta", () => {
    const r = validarSenha("abc", "abc");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro).toBe("A senha ainda não cumpre todos os requisitos.");
  });

  it("os requisitos têm texto para a tela", () => {
    expect(REQUISITOS_SENHA.map((r) => r.texto)).toEqual([
      "Pelo menos 12 caracteres",
      "Uma letra maiúscula",
      "Uma letra minúscula",
      "Um número",
      "Um símbolo (ex.: # ! @ ?)",
    ]);
  });
});
