import { describe, expect, it } from "vitest";
import { deveAtualizar, INTERVALO_MINIMO_MS } from "./atualizacao";

const T0 = 1_000_000;

describe("deveAtualizar", () => {
  it("no máximo uma vez a cada 30 s", () => {
    expect(INTERVALO_MINIMO_MS).toBe(30_000);
  });

  it("voltou à aba depois de 30 s, sem alteração não salva: atualiza", () => {
    expect(deveAtualizar({ agora: T0 + 30_000, ultima: T0, visivel: true, alteracaoNaoSalva: false })).toBe(true);
  });

  it("menos de 30 s desde a última: não atualiza", () => {
    expect(deveAtualizar({ agora: T0 + 29_999, ultima: T0, visivel: true, alteracaoNaoSalva: false })).toBe(false);
  });

  it("com um formulário alterado e não salvo: não atualiza (nada se perde)", () => {
    expect(deveAtualizar({ agora: T0 + 60_000, ultima: T0, visivel: true, alteracaoNaoSalva: true })).toBe(false);
  });

  it("aba escondida: não atualiza", () => {
    expect(deveAtualizar({ agora: T0 + 60_000, ultima: T0, visivel: false, alteracaoNaoSalva: false })).toBe(false);
  });
});
