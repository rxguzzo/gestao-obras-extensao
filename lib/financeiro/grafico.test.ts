import { describe, expect, it } from "vitest";
import { escalaDoGrafico, formatarReaisCurto, mesesDoGrafico, recebimentosPorMes } from "./grafico";

const HOJE = "2026-12-08";

function parcela(valor: string, vencimento: string, recebidaEm: string | null = null) {
  return { valor, vencimento, recebidaEm };
}

describe("mesesDoGrafico", () => {
  it("6 meses antes, o mês atual e 3 depois, virando o ano", () => {
    const meses = mesesDoGrafico(HOJE);
    expect(meses.map((m) => m.rotulo)).toEqual([
      "Jun/26",
      "Jul/26",
      "Ago/26",
      "Set/26",
      "Out/26",
      "Nov/26",
      "Dez/26",
      "Jan/27",
      "Fev/27",
      "Mar/27",
    ]);
    expect(meses.map((m) => m.tipo)).toEqual([...Array(6).fill("passado"), "atual", "futuro", "futuro", "futuro"]);
    expect(meses[6]).toMatchObject({ chave: "2026-12", rotuloLongo: "dezembro de 2026" });
  });
  it("janeiro olha para o ano anterior", () => {
    expect(mesesDoGrafico("2027-01-31").map((m) => m.chave)[0]).toBe("2026-07");
  });
});

describe("recebimentosPorMes", () => {
  it("recebida conta no mês do RECEBIMENTO, não do vencimento", () => {
    const r = recebimentosPorMes([parcela("1000.00", "2026-10-20", "2026-11-03")], HOJE);
    expect(r.meses.find((m) => m.chave === "2026-11")?.recebido).toBe(100000);
    expect(r.meses.find((m) => m.chave === "2026-10")?.recebido).toBe(0);
    expect(r.totais).toEqual({ recebido: 100000, vencido: 0, previsto: 0 });
  });

  it("não recebida conta no mês do vencimento: vencida antes de hoje, prevista a partir de hoje", () => {
    const r = recebimentosPorMes(
      [
        parcela("100.00", "2026-12-03"), // vencida neste mês
        parcela("200.00", HOJE), // vence hoje: ainda prevista
        parcela("300.00", "2027-02-10"),
        parcela("50.00", "2026-09-01"), // vencida num mês passado
      ],
      HOJE,
    );
    const dez = r.meses.find((m) => m.chave === "2026-12");
    expect(dez).toMatchObject({ recebido: 0, vencido: 10000, previsto: 20000, total: 30000 });
    expect(r.meses.find((m) => m.chave === "2027-02")?.previsto).toBe(30000);
    expect(r.meses.find((m) => m.chave === "2026-09")?.vencido).toBe(5000);
    expect(r.totais).toEqual({ recebido: 0, vencido: 15000, previsto: 50000 });
  });

  it("cada parcela entra uma vez só (sem duplicar recebido e previsto)", () => {
    const parcelas = [parcela("100.00", "2026-12-20", "2026-12-05"), parcela("100.00", "2026-12-20")];
    const r = recebimentosPorMes(parcelas, HOJE);
    const soma = r.meses.reduce((t, m) => t + m.total, 0);
    expect(soma).toBe(20000);
  });

  it("fora do período: contadas à parte, nunca somem sem aviso", () => {
    const r = recebimentosPorMes(
      [
        parcela("10.00", "2026-04-10"), // vencida antes da janela
        parcela("20.00", "2027-04-01"), // vence depois da janela
        parcela("30.00", "2026-01-10", "2026-02-01"), // recebida antes da janela: histórico antigo
      ],
      HOJE,
    );
    expect(r.totais).toEqual({ recebido: 0, vencido: 0, previsto: 0 });
    expect(r.fora).toEqual({
      vencidasAntes: { quantidade: 1, total: 1000 },
      depois: { quantidade: 1, total: 2000 },
    });
  });

  it("o maior mês define a escala", () => {
    const r = recebimentosPorMes([parcela("100.00", "2027-01-05"), parcela("250.00", "2027-01-20")], HOJE);
    expect(r.maximo).toBe(35000);
  });

  it("sem parcelas: tudo zero", () => {
    const r = recebimentosPorMes([], HOJE);
    expect(r.maximo).toBe(0);
    expect(r.meses).toHaveLength(10);
  });
});

describe("escalaDoGrafico", () => {
  it("topo 'redondo' acima do maior valor, com 4 divisões", () => {
    // Maior mês R$ 135.600 → passo de R$ 50.000, topo R$ 200.000.
    expect(escalaDoGrafico(13560000)).toEqual({ topo: 20000000, marcas: [0, 5000000, 10000000, 15000000, 20000000] });
    // R$ 82.500 → passo R$ 25.000, topo R$ 100.000.
    expect(escalaDoGrafico(8250000).topo).toBe(10000000);
  });
  it("valor exatamente no limite cabe", () => {
    expect(escalaDoGrafico(10000000).topo).toBe(10000000);
  });
  it("zero não divide por zero", () => {
    expect(escalaDoGrafico(0).topo).toBeGreaterThan(0);
  });
  it("valores pequenos: passo de reais inteiros (o eixo mostra reais sem centavos)", () => {
    // Maior mês R$ 8 → passo R$ 2, topo R$ 8 (e não passos de R$ 2,50).
    const { marcas } = escalaDoGrafico(800);
    expect(marcas.every((m) => m % 100 === 0)).toBe(true);
    expect(marcas.at(-1)).toBeGreaterThanOrEqual(800);
    expect(escalaDoGrafico(30).marcas).toEqual([0, 100, 200, 300, 400]);
  });
});

describe("formatarReaisCurto (rótulo em cima da barra)", () => {
  it("sem centavos, arredondado", () => {
    expect(formatarReaisCurto(8250000)).toBe("R$ 82.500");
    expect(formatarReaisCurto(8250050)).toBe("R$ 82.501");
    expect(formatarReaisCurto(0)).toBe("R$ 0");
  });
});
