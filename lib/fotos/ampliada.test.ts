import { describe, expect, it } from "vitest";
import { direcaoDoGesto, vizinhas } from "./ampliada";

describe("vizinhas (anterior e próxima, sem dar a volta)", () => {
  it("no meio, as duas", () => {
    expect(vizinhas(2, 14)).toEqual({ anterior: 1, proxima: 3 });
  });
  it("na primeira, sem anterior; na última, sem próxima", () => {
    expect(vizinhas(0, 14)).toEqual({ anterior: null, proxima: 1 });
    expect(vizinhas(13, 14)).toEqual({ anterior: 12, proxima: null });
  });
  it("uma foto só: nenhuma", () => {
    expect(vizinhas(0, 1)).toEqual({ anterior: null, proxima: null });
  });
});

describe("direcaoDoGesto (deslizar no celular)", () => {
  it("para a esquerda passa para a próxima; para a direita, a anterior", () => {
    expect(direcaoDoGesto(-80, 5)).toBe("proxima");
    expect(direcaoDoGesto(90, -10)).toBe("anterior");
  });
  it("gesto curto ou mais vertical que horizontal não troca", () => {
    expect(direcaoDoGesto(-40, 0)).toBeNull();
    expect(direcaoDoGesto(-60, 100)).toBeNull();
  });
});
