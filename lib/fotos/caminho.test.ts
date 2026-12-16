import { describe, expect, it } from "vitest";
import { caminhosDaFoto } from "./caminho";

describe("caminhosDaFoto", () => {
  it("sempre na pasta da obra, com o id da foto (nunca o nome do arquivo do celular)", () => {
    expect(caminhosDaFoto("obra-1", "foto-9")).toEqual({
      caminho: "obra-1/foto-9.jpg",
      caminhoMiniatura: "obra-1/foto-9-mini.jpg",
    });
  });
});
