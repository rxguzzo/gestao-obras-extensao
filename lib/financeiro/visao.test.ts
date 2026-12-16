import { describe, expect, it } from "vitest";
import { montarVisaoFinanceira, type ObraFinanceira } from "./visao";
import type { Parcela } from "./parcelas";

const HOJE = "2026-12-08";

function parcela(dados: Partial<Parcela> & { id: string; vencimento: string }): Parcela {
  return { valor: "1000.00", recebidaEm: null, ...dados };
}

function obra(dados: Partial<ObraFinanceira> & { id: string }): ObraFinanceira {
  return {
    nomeCliente: "Cliente",
    endereco: "Rua A, 1",
    valorFechado: "3000.00",
    parcelas: [],
    compras: [],
    ...dados,
  };
}

describe("montarVisaoFinanceira", () => {
  it("soma os totais de todas as obras em centavos", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({
          id: "o1",
          valorFechado: "1000.10",
          parcelas: [parcela({ id: "p1", valor: "500.05", vencimento: "2026-12-01", recebidaEm: "2026-12-01" })],
          compras: [{ valor: "100.01" }],
        }),
        obra({ id: "o2", valorFechado: "2000.20", compras: [{ valor: null }] }),
      ],
      HOJE,
    );
    expect(visao.totais.valorFechado).toBe(300030);
    expect(visao.totais.recebido).toBe(50005);
    expect(visao.totais.saldoAReceber).toBe(250025);
    expect(visao.totais.custoMaterial).toBe(10001);
    expect(visao.totais.lucroMaterial).toBe(290029);
    expect(visao.totais.comprasSemValor).toBe(1);
  });

  it("vencidas: só não recebidas com vencimento antes de hoje, da mais antiga para a mais nova", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({
          id: "o1",
          nomeCliente: "Bia",
          parcelas: [
            parcela({ id: "a", vencimento: "2026-12-05" }),
            parcela({ id: "b", vencimento: "2026-11-30", recebidaEm: "2026-12-01" }),
            parcela({ id: "c", vencimento: HOJE }),
          ],
        }),
        obra({ id: "o2", nomeCliente: "Ana", parcelas: [parcela({ id: "d", vencimento: "2026-12-01" })] }),
      ],
      HOJE,
    );
    expect(visao.vencidas.map((item) => item.parcela.id)).toEqual(["d", "a"]);
    expect(visao.vencidas[0]).toMatchObject({ obraId: "o2", nomeCliente: "Ana", diasDeAtraso: 7 });
  });

  it("próximas: de hoje até hoje + 30 (intervalo fechado), sem as recebidas", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({
          id: "o1",
          parcelas: [
            parcela({ id: "hoje", vencimento: HOJE }),
            parcela({ id: "limite", vencimento: "2027-01-07" }),
            parcela({ id: "fora", vencimento: "2027-01-08" }),
            parcela({ id: "paga", vencimento: "2026-12-10", recebidaEm: "2026-12-08" }),
          ],
        }),
      ],
      HOJE,
    );
    expect(visao.proximas.map((item) => item.parcela.id)).toEqual(["hoje", "limite"]);
    expect(visao.proximas30.quantidade).toBe(2);
    expect(visao.proximas30.total).toBe(200000);
  });

  it("no empate de vencimento, ordena pelo cliente (pt-BR)", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({ id: "o1", nomeCliente: "Érica", parcelas: [parcela({ id: "x", vencimento: "2026-12-10" })] }),
        obra({ id: "o2", nomeCliente: "Bruno", parcelas: [parcela({ id: "y", vencimento: "2026-12-10" })] }),
      ],
      HOJE,
    );
    expect(visao.proximas.map((item) => item.nomeCliente)).toEqual(["Bruno", "Érica"]);
  });

  it("saldo por obra: só as que têm saldo a receber ou recebido a mais, do maior saldo para o menor", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({ id: "quitada", valorFechado: "1000.00", parcelas: [parcela({ id: "p", vencimento: "2026-12-01", recebidaEm: "2026-12-01" })] }),
        obra({ id: "pequena", valorFechado: "500.00" }),
        obra({ id: "grande", valorFechado: "9000.00" }),
      ],
      HOJE,
    );
    expect(visao.saldoPorObra.map((item) => item.obraId)).toEqual(["grande", "pequena"]);
    expect(visao.saldoPorObra[0].resumo.saldoAReceber).toBe(900000);
  });

  it("recebido a mais: fora do \"A receber\", mas a obra aparece no saldo por obra (depois das que devem)", () => {
    const visao = montarVisaoFinanceira(
      [
        obra({
          id: "a-mais",
          valorFechado: "500.00",
          parcelas: [parcela({ id: "p", valor: "700.00", vencimento: "2026-12-01", recebidaEm: "2026-12-01" })],
        }),
        obra({ id: "devendo", valorFechado: "1000.00" }),
      ],
      HOJE,
    );
    expect(visao.totais.saldoAReceber).toBe(100000);
    expect(visao.totais.recebidoAMais).toBe(20000);
    expect(visao.saldoPorObra.map((item) => item.obraId)).toEqual(["devendo", "a-mais"]);
    expect(visao.saldoPorObra[1].resumo.recebidoAMais).toBe(20000);
  });

  it("sem obras: tudo zerado e listas vazias", () => {
    const visao = montarVisaoFinanceira([], HOJE);
    expect(visao.totais.saldoAReceber).toBe(0);
    expect(visao.vencidas).toEqual([]);
    expect(visao.proximas).toEqual([]);
    expect(visao.saldoPorObra).toEqual([]);
  });
});
