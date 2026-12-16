import { describe, expect, it } from "vitest";
import { ABA_PADRAO, hrefDaAba, lerAba, ROTULO_ABA, ROTULO_CURTO_ABA } from "./abas";

describe("lerAba (?aba= da ficha da obra)", () => {
  it("aceita as quatro abas", () => {
    expect(lerAba("fotos")).toBe("fotos");
    expect(lerAba("dados")).toBe("dados");
    expect(lerAba("compras")).toBe("compras");
    expect(lerAba("financeiro")).toBe("financeiro");
  });
  it("sem parâmetro ou desconhecido: Dados da obra", () => {
    expect(ABA_PADRAO).toBe("dados");
    expect(lerAba(undefined)).toBe("dados");
    expect(lerAba("")).toBe("dados");
    expect(lerAba("FINANCEIRO")).toBe("dados");
    expect(lerAba("qualquer")).toBe("dados");
  });
  it("parâmetro repetido usa o primeiro", () => {
    expect(lerAba(["compras", "financeiro"])).toBe("compras");
  });
});

describe("hrefDaAba", () => {
  it("monta o endereço da aba, com âncora opcional", () => {
    expect(hrefDaAba("abc", "financeiro")).toBe("/obras/abc?aba=financeiro");
    expect(hrefDaAba("abc", "compras", "compras")).toBe("/obras/abc?aba=compras#compras");
  });
  it("a aba padrão não precisa do parâmetro", () => {
    expect(hrefDaAba("abc", "dados")).toBe("/obras/abc");
  });
  it("parâmetros extras vêm antes da âncora", () => {
    expect(hrefDaAba("abc", "financeiro", "financeiro", { financeiro: "1" })).toBe(
      "/obras/abc?aba=financeiro&financeiro=1#financeiro",
    );
    expect(hrefDaAba("abc", "dados", undefined, { salvo: "1" })).toBe("/obras/abc?salvo=1");
  });
});

describe("rótulos das abas", () => {
  it("no celular, só a primeira fica curta", () => {
    expect(ROTULO_ABA.dados).toBe("Dados da obra");
    expect(ROTULO_CURTO_ABA).toEqual({ dados: "Dados", compras: "Compras", financeiro: "Financeiro", fotos: "Fotos" });
  });
  it("a aba Fotos tem endereço próprio", () => {
    expect(hrefDaAba("abc", "fotos")).toBe("/obras/abc?aba=fotos");
  });
});
