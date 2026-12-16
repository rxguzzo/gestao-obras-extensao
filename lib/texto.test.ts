import { describe, expect, it } from "vitest";
import { temCaractereDeControle } from "./texto";

describe("temCaractereDeControle", () => {
  // Quebra de linha, tabulação e outros caracteres "invisíveis" de controle
  // não fazem sentido num campo de uma linha (nome, endereço). Eles chegam
  // quando alguém cola texto de outro lugar ou chama a API direto.
  it.each([
    ["quebra de linha", "Rua A\nCasa 2"],
    ["retorno de carro", "Rua A\rCasa 2"],
    ["tabulação", "Rua A\tCasa 2"],
    ["caractere nulo", "Rua A\u0000"],
    ["DEL", "Rua A\u007f"],
  ])("%s → true", (_caso, texto) => {
    expect(temCaractereDeControle(texto)).toBe(true);
  });

  it.each([
    ["acentos", "Alumínio Ação"],
    ["ponto médio e vírgula", "Rua 1, 100 · Centro"],
    ["emoji", "Obra 🙂"],
    ["vazio", ""],
  ])("%s → false", (_caso, texto) => {
    expect(temCaractereDeControle(texto)).toBe(false);
  });
});
