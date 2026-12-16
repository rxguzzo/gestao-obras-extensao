import { describe, expect, it } from "vitest";
import { medidasReduzidas } from "./reduzir";

describe("medidasReduzidas (lado maior até o limite, sem ampliar)", () => {
  it("paisagem", () => {
    expect(medidasReduzidas(4032, 3024, 1600)).toEqual({ largura: 1600, altura: 1200 });
  });
  it("retrato", () => {
    expect(medidasReduzidas(3024, 4032, 1600)).toEqual({ largura: 1200, altura: 1600 });
  });
  it("quadrada", () => {
    expect(medidasReduzidas(3000, 3000, 480)).toEqual({ largura: 480, altura: 480 });
  });
  it("menor que o limite: fica como está", () => {
    expect(medidasReduzidas(800, 600, 1600)).toEqual({ largura: 800, altura: 600 });
  });
  it("arredonda e nunca chega a zero", () => {
    expect(medidasReduzidas(5000, 7, 480)).toEqual({ largura: 480, altura: 1 });
    expect(medidasReduzidas(1001, 1000, 480)).toEqual({ largura: 480, altura: 480 });
  });
});
