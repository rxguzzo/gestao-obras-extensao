import { describe, expect, it } from "vitest";
import { composicaoDoValorFechado, formatarPercentual } from "./composicao";

// Centavos: 3.240.000 = R$ 32.400,00.
function resumo(valorFechado: number, custoMaterial: number, comprasSemValor = 0, totalCompras = 3) {
  return { valorFechado, custoMaterial, comprasSemValor, totalCompras };
}

describe("composicaoDoValorFechado", () => {
  it("divide o valor fechado em custo e lucro sobre o material, com décimos de %", () => {
    // R$ 9.800 de R$ 32.400 = 30,246…% → 30,2%; o lucro completa 100%.
    expect(composicaoDoValorFechado(resumo(3240000, 980000))).toEqual({
      tipo: "normal",
      valorFechado: 3240000,
      custo: 980000,
      lucro: 2260000,
      decimosCusto: 302,
      decimosLucro: 698,
      provisorio: false,
      comprasSemValor: 0,
    });
  });

  it("os dois percentuais sempre somam 100,0%", () => {
    // 1/3 = 33,33…% → 33,3% e 66,7%.
    const c = composicaoDoValorFechado(resumo(300, 100));
    expect(c.tipo === "normal" && c.decimosCusto + c.decimosLucro).toBe(1000);
    expect(c.tipo === "normal" && [c.decimosCusto, c.decimosLucro]).toEqual([333, 667]);
  });

  it("custo minúsculo não aparece como 0,0%, nem lucro minúsculo", () => {
    const pouco = composicaoDoValorFechado(resumo(100000000, 1));
    expect(pouco.tipo === "normal" && pouco.decimosCusto).toBe(1);
    const quase = composicaoDoValorFechado(resumo(100000000, 99999999));
    expect(quase.tipo === "normal" && [quase.decimosCusto, quase.decimosLucro]).toEqual([999, 1]);
  });

  it("custo igual ao valor fechado: lucro zero (100% custo)", () => {
    const c = composicaoDoValorFechado(resumo(500000, 500000));
    expect(c).toMatchObject({ tipo: "normal", lucro: 0, decimosCusto: 1000, decimosLucro: 0 });
  });

  it("custo maior que o valor fechado: sem percentuais, com o excedente", () => {
    expect(composicaoDoValorFechado(resumo(500000, 650000))).toEqual({
      tipo: "custo_maior",
      valorFechado: 500000,
      custo: 650000,
      excedente: 150000,
      provisorio: false,
      comprasSemValor: 0,
    });
  });

  it("sem custo registrado: não desenha barra (100% de lucro enganaria)", () => {
    expect(composicaoDoValorFechado(resumo(500000, 0, 0, 0))).toEqual({
      tipo: "sem_custo",
      provisorio: false,
      comprasSemValor: 0,
      totalCompras: 0,
    });
    expect(composicaoDoValorFechado(resumo(500000, 0, 2, 2))).toEqual({
      tipo: "sem_custo",
      provisorio: true,
      comprasSemValor: 2,
      totalCompras: 2,
    });
  });

  it("compras sem valor: resultado provisório", () => {
    expect(composicaoDoValorFechado(resumo(3240000, 980000, 2))).toMatchObject({ tipo: "normal", provisorio: true, comprasSemValor: 2 });
    expect(composicaoDoValorFechado(resumo(500000, 650000, 1))).toMatchObject({ tipo: "custo_maior", provisorio: true });
  });

  it("valor fechado zero (o banco não deixa, mas sem dividir por zero)", () => {
    expect(composicaoDoValorFechado(resumo(0, 100))).toEqual({ tipo: "sem_valor_fechado" });
    expect(composicaoDoValorFechado(resumo(-100, 0))).toEqual({ tipo: "sem_valor_fechado" });
  });
});

describe("formatarPercentual", () => {
  it.each([
    [302, "30,2%"],
    [1000, "100,0%"],
    [0, "0,0%"],
    [5, "0,5%"],
  ])("%d décimos → %s", (decimos, texto) => {
    expect(formatarPercentual(decimos)).toBe(texto);
  });
});
