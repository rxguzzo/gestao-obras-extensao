import { describe, expect, it } from "vitest";
import {
  estadoDaParcela,
  ordenarParcelas,
  rotuloDaParcela,
  resumoFinanceiro,
  somarResumos,
  textoComprasSemValor,
  textoDiferencaParcelas,
  type Parcela,
} from "./parcelas";

const HOJE = "2026-12-08";

function parcela(dados: Partial<Parcela> & { vencimento: string }): Parcela {
  return { id: "p", valor: "1000.00", recebidaEm: null, ...dados };
}

describe("estadoDaParcela (hoje injetado)", () => {
  it("recebida, mesmo vencida", () => {
    expect(estadoDaParcela(parcela({ vencimento: "2026-12-01", recebidaEm: "2026-12-05" }), HOJE)).toBe("recebida");
  });
  it("vencida no dia seguinte ao vencimento", () => {
    expect(estadoDaParcela(parcela({ vencimento: "2026-12-07" }), HOJE)).toBe("vencida");
  });
  it("no próprio dia: vence hoje (ainda não vencida)", () => {
    expect(estadoDaParcela(parcela({ vencimento: HOJE }), HOJE)).toBe("vence_hoje");
  });
  it("depois de hoje: a vencer", () => {
    expect(estadoDaParcela(parcela({ vencimento: "2026-12-09" }), HOJE)).toBe("a_vencer");
  });
});

describe("ordenarParcelas", () => {
  it("por vencimento; no empate, pelo id (ordem estável)", () => {
    const lista = [
      parcela({ id: "b", vencimento: "2026-12-10" }),
      parcela({ id: "c", vencimento: "2026-11-01" }),
      parcela({ id: "a", vencimento: "2026-12-10" }),
    ];
    expect(ordenarParcelas(lista).map((p) => p.id)).toEqual(["c", "a", "b"]);
  });
});

describe("resumoFinanceiro", () => {
  const parcelas = [
    parcela({ id: "1", valor: "32400.00", vencimento: "2026-10-24", recebidaEm: "2026-10-24" }),
    parcela({ id: "2", valor: "19440.00", vencimento: "2026-11-18", recebidaEm: "2026-11-20" }),
    parcela({ id: "3", valor: "12960.00", vencimento: "2026-12-03" }),
  ];

  it("valor fechado, recebido, saldo, vencidas, custo e lucro em centavos", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "64800.00",
      parcelas,
      compras: [{ valor: "14200.00" }, { valor: "18600.00" }, { valor: "3150.00" }],
      hoje: HOJE,
    });
    expect(resumo).toEqual({
      valorFechado: 6480000,
      recebido: 5184000,
      saldoAReceber: 1296000,
      recebidoAMais: 0,
      somaParcelas: 6480000,
      diferencaParcelas: 0,
      vencidas: { quantidade: 1, total: 1296000 },
      custoMaterial: 3595000,
      comprasSemValor: 0,
      totalCompras: 3,
      lucroMaterial: 2885000,
    });
  });

  it("compras sem valor ficam fora do custo e são contadas (lucro incompleto)", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "32400.00",
      parcelas: [],
      compras: [{ valor: null }, { valor: "9800.00" }, { valor: null }],
      hoje: HOJE,
    });
    expect(resumo.custoMaterial).toBe(980000);
    expect(resumo.comprasSemValor).toBe(2);
    expect(resumo.lucroMaterial).toBe(2260000);
  });

  it("sem parcelas: o saldo é o valor fechado e a diferença também", () => {
    const resumo = resumoFinanceiro({ valorFechado: "18750.00", parcelas: [], compras: [], hoje: HOJE });
    expect(resumo.saldoAReceber).toBe(1875000);
    expect(resumo.somaParcelas).toBe(0);
    expect(resumo.diferencaParcelas).toBe(1875000);
  });

  it("parcelas somando mais que o valor fechado: diferença negativa (só aviso)", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "1000.00",
      parcelas: [parcela({ valor: "600.00", vencimento: HOJE }), parcela({ valor: "500.00", vencimento: HOJE })],
      compras: [],
      hoje: HOJE,
    });
    expect(resumo.diferencaParcelas).toBe(-10000);
  });

  it("recebido mais que o valor fechado: saldo 0 e \"recebido a mais\" com a diferença", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "1000.00",
      parcelas: [
        parcela({ id: "a", valor: "600.00", vencimento: "2026-12-01", recebidaEm: "2026-12-01" }),
        parcela({ id: "b", valor: "500.10", vencimento: "2026-12-02", recebidaEm: "2026-12-02" }),
      ],
      compras: [],
      hoje: HOJE,
    });
    expect(resumo.recebido).toBe(110010);
    expect(resumo.saldoAReceber).toBe(0);
    expect(resumo.recebidoAMais).toBe(10010);
  });

  it("recebido exatamente o valor fechado: saldo 0 e nada a mais", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "1000.00",
      parcelas: [parcela({ valor: "1000.00", vencimento: HOJE, recebidaEm: HOJE })],
      compras: [],
      hoje: HOJE,
    });
    expect(resumo.saldoAReceber).toBe(0);
    expect(resumo.recebidoAMais).toBe(0);
  });

  it("lucro pode ficar negativo (compras maiores que o valor fechado)", () => {
    const resumo = resumoFinanceiro({ valorFechado: "100.00", parcelas: [], compras: [{ valor: "150.10" }], hoje: HOJE });
    expect(resumo.lucroMaterial).toBe(-5010);
  });

  it("centavos: 3 parcelas de 33,33 + 33,33 + 33,34 batem com 100,00", () => {
    const resumo = resumoFinanceiro({
      valorFechado: "100.00",
      parcelas: [
        parcela({ id: "a", valor: "33.33", vencimento: HOJE }),
        parcela({ id: "b", valor: "33.33", vencimento: HOJE }),
        parcela({ id: "c", valor: "33.34", vencimento: HOJE }),
      ],
      compras: [],
      hoje: HOJE,
    });
    expect(resumo.diferencaParcelas).toBe(0);
  });
});

describe("somarResumos (cliente com várias obras)", () => {
  it("soma cada campo", () => {
    const a = resumoFinanceiro({ valorFechado: "100.00", parcelas: [], compras: [{ valor: null }], hoje: HOJE });
    const b = resumoFinanceiro({
      valorFechado: "50.50",
      parcelas: [parcela({ valor: "50.50", vencimento: "2026-12-01" })],
      compras: [{ valor: "10.00" }],
      hoje: HOJE,
    });
    const total = somarResumos([a, b]);
    expect(total.valorFechado).toBe(15050);
    expect(total.saldoAReceber).toBe(15050);
    expect(total.vencidas).toEqual({ quantidade: 1, total: 5050 });
    expect(total.comprasSemValor).toBe(1);
    expect(total.totalCompras).toBe(2);
  });

  it("o total soma só os saldos positivos: obra com recebido a mais não desconta das outras", () => {
    const devendo = resumoFinanceiro({ valorFechado: "1000.00", parcelas: [], compras: [], hoje: HOJE });
    const pagaAMais = resumoFinanceiro({
      valorFechado: "500.00",
      parcelas: [parcela({ valor: "700.00", vencimento: "2026-12-01", recebidaEm: "2026-12-01" })],
      compras: [],
      hoje: HOJE,
    });
    const total = somarResumos([devendo, pagaAMais]);
    expect(total.saldoAReceber).toBe(100000);
    expect(total.recebidoAMais).toBe(20000);
  });

  it("lista vazia = tudo zero", () => {
    expect(somarResumos([]).valorFechado).toBe(0);
  });
});

describe("textos", () => {
  it("diferença zero: sem aviso", () => {
    expect(textoDiferencaParcelas(0, 100)).toBeNull();
  });
  it("faltam", () => {
    expect(textoDiferencaParcelas(495000, 12495000)).toBe(
      "As parcelas somam R$ 124.950,00: faltam R$ 4.950,00 para o valor fechado.",
    );
  });
  it("passam", () => {
    expect(textoDiferencaParcelas(-10000, 110000)).toBe(
      "As parcelas somam R$ 1.100,00: passam R$ 100,00 do valor fechado.",
    );
  });
  it.each([
    [0, null],
    [1, "1 compra sem valor"],
    [3, "3 compras sem valor"],
  ])("%d compras sem valor → %s", (n, texto) => {
    expect(textoComprasSemValor(n)).toBe(texto);
  });
});

describe("rotuloDaParcela (selo da tabela, com os dias)", () => {
  it("a vencer mostra quantos dias faltam", () => {
    expect(rotuloDaParcela(parcela({ vencimento: "2026-12-16" }), HOJE)).toBe("A vencer (8 dias)");
    expect(rotuloDaParcela(parcela({ vencimento: "2026-12-09" }), HOJE)).toBe("A vencer (1 dia)");
  });
  it("vencida mostra há quantos dias", () => {
    expect(rotuloDaParcela(parcela({ vencimento: "2026-12-07" }), HOJE)).toBe("Vencida (1 dia)");
    expect(rotuloDaParcela(parcela({ vencimento: "2026-11-08" }), HOJE)).toBe("Vencida (30 dias)");
  });
  it("vence hoje e recebida: só o estado", () => {
    expect(rotuloDaParcela(parcela({ vencimento: HOJE }), HOJE)).toBe("Vence hoje");
    expect(rotuloDaParcela(parcela({ vencimento: "2026-11-08", recebidaEm: "2026-11-10" }), HOJE)).toBe("Recebida");
  });
});
