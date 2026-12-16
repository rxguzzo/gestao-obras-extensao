import { describe, expect, it } from "vitest";
import { limitarLista } from "./limitar";

// Lista de exemplo: "a1", "a2", ... na ordem em que o painel entregaria.
const lista = (n: number) => Array.from({ length: n }, (_, i) => `a${i + 1}`);

describe("limitarLista", () => {
  it("sem itens: nada visível e nada de fora", () => {
    expect(limitarLista([], 5)).toEqual({ visiveis: [], restantes: 0 });
  });

  it("exatamente 5 com máximo 5: todos visíveis, nenhum de fora (sem link)", () => {
    expect(limitarLista(lista(5), 5)).toEqual({ visiveis: lista(5), restantes: 0 });
  });

  it("6 com máximo 5: os 5 primeiros, na mesma ordem, e 1 de fora (com link)", () => {
    expect(limitarLista(lista(6), 5)).toEqual({ visiveis: ["a1", "a2", "a3", "a4", "a5"], restantes: 1 });
  });

  it("não altera a lista original", () => {
    const original = lista(6);
    limitarLista(original, 5);
    expect(original).toEqual(lista(6));
  });
});
