import { describe, expect, it } from "vitest";
import { buscarTodasAsLinhas, LINHAS_POR_PAGINA } from "./paginas";

// Buscador falso: imita uma tabela com `total` linhas e o .range(de, ate)
// do Supabase (os dois limites inclusos), devolvendo no máximo 1.000 por vez,
// como o servidor de verdade. Guarda cada pedido para os testes conferirem.
function tabelaFalsa(total: number) {
  const linhas = Array.from({ length: total }, (_, i) => ({ n: i + 1 }));
  const pedidos: [number, number][] = [];
  const buscar = async (de: number, ate: number) => {
    pedidos.push([de, ate]);
    const fim = Math.min(ate + 1, de + 1000);
    return { data: linhas.slice(de, fim), error: null };
  };
  return { buscar, pedidos };
}

describe("buscarTodasAsLinhas", () => {
  it("usa páginas de 1.000 (o máximo do Supabase)", () => {
    expect(LINHAS_POR_PAGINA).toBe(1000);
  });

  it.each([
    [0, 1],
    [999, 1],
    [1000, 2], // a 1ª página veio cheia: pode haver mais, então pede a 2ª (vazia)
    [1001, 2],
    [2500, 3],
  ])("%i linhas: traz todas, na ordem, em %i consulta(s)", async (total, consultas) => {
    const { buscar, pedidos } = tabelaFalsa(total);
    const { data, error } = await buscarTodasAsLinhas(buscar);
    expect(error).toBeNull();
    expect(data).toHaveLength(total);
    expect(data?.map((l) => l.n)).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    expect(pedidos).toHaveLength(consultas);
  });

  it("pede faixas seguidas, sem repetir nem pular linha", async () => {
    const { buscar, pedidos } = tabelaFalsa(2500);
    await buscarTodasAsLinhas(buscar);
    expect(pedidos).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("erro em qualquer página: devolve o erro e nenhuma linha (nunca uma lista pela metade)", async () => {
    let chamada = 0;
    const erro = { code: "500", message: "falhou" };
    const buscar = async (de: number, ate: number) => {
      chamada++;
      if (chamada === 2) return { data: null, error: erro };
      return { data: Array.from({ length: ate - de + 1 }, () => ({})), error: null };
    };
    const resultado = await buscarTodasAsLinhas(buscar);
    expect(resultado).toEqual({ data: null, error: erro });
  });

  it("data null sem erro conta como página vazia", async () => {
    const resultado = await buscarTodasAsLinhas(async () => ({ data: null, error: null }));
    expect(resultado).toEqual({ data: [], error: null });
  });
});
