import { describe, expect, it } from "vitest";
import { imagemDaObra } from "./capa";

describe("imagemDaObra (cabeçalho e cards escuros)", () => {
  it("com capa: a miniatura da capa, marcada como capa", () => {
    expect(imagemDaObra("https://assinado/mini.jpg")).toEqual({ src: "https://assinado/mini.jpg", ehCapa: true });
  });
  it("sem capa: nenhuma imagem (fundo ink), sem o selo de capa", () => {
    expect(imagemDaObra(null)).toEqual({ src: null, ehCapa: false });
  });
});
