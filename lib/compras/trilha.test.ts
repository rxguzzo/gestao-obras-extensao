import { describe, expect, it } from "vitest";
import { acaoDaCompra, resumoDaAbaCompras, trilhaDaCompra } from "./trilha";

const HOJE = "2026-12-08";

type Extra = {
  nomeMaterial?: string;
  prazoDias?: number;
  pedido?: string | null;
  chegada?: string | null;
  dataIniciar?: string | null;
  valor?: string | null;
};
const compra = (extra: Extra = {}) => ({
  nomeMaterial: "Vidro",
  prazoDias: 10,
  dataIniciar: "2026-11-20",
  pedido: null,
  chegada: null,
  valor: null,
  ...extra,
});

describe("trilhaDaCompra", () => {
  it("sem pedido: nada feito, o passo atual é o Pedido, com a data de iniciar", () => {
    const t = trilhaDaCompra(compra(), "a_pedir");
    expect(t.map((p) => p.situacao)).toEqual(["atual", "futuro", "futuro"]);
    expect(t[0]).toMatchObject({ passo: "pedido", rotulo: "Pedido", detalhe: "iniciar 20/11", atencao: false });
    expect(t[1].detalhe).toBe("previsto 30/11"); // iniciar + prazo
    expect(t[2].detalhe).toBe(null);
  });

  it("pedido esquecido: o passo Pedido pede atenção", () => {
    const t = trilhaDaCompra(compra(), "pedido_esquecido");
    expect(t[0]).toMatchObject({ situacao: "atual", atencao: true });
  });

  it("aguardando medição: sem passo atual (o pedido ainda não pode ser feito)", () => {
    const t = trilhaDaCompra(compra(), "aguardando_medicao");
    expect(t.map((p) => p.situacao)).toEqual(["futuro", "futuro", "futuro"]);
  });

  it("sem data de iniciar: sem detalhe no pedido e sem previsão", () => {
    const t = trilhaDaCompra(compra({ dataIniciar: null }), "a_pedir");
    expect(t[0].detalhe).toBe(null);
    expect(t[1].detalhe).toBe(null);
  });

  it("a caminho: Pedido feito com a data, A caminho é o atual com a chegada prevista (pedido + prazo)", () => {
    const t = trilhaDaCompra(compra({ pedido: "2026-12-01" }), "a_caminho");
    expect(t.map((p) => p.situacao)).toEqual(["feito", "atual", "futuro"]);
    expect(t[0].detalhe).toBe("01/12");
    expect(t[1]).toMatchObject({ detalhe: "previsto 11/12", atencao: false });
  });

  it("chegada atrasada: o passo A caminho pede atenção", () => {
    const t = trilhaDaCompra(compra({ pedido: "2026-11-20" }), "chegada_atrasada");
    expect(t[1]).toMatchObject({ situacao: "atual", atencao: true, detalhe: "previsto 30/11" });
  });

  it("chegou: os três feitos, com a data real da chegada", () => {
    const t = trilhaDaCompra(compra({ pedido: "2026-11-20", chegada: "2026-11-29" }), "chegou");
    expect(t.map((p) => p.situacao)).toEqual(["feito", "feito", "feito"]);
    expect(t[2].detalhe).toBe("29/11");
  });
});

describe("acaoDaCompra", () => {
  it("a próxima ação de cada estado (as mesmas regras de sempre)", () => {
    expect(acaoDaCompra("a_pedir")).toBe("pedido");
    expect(acaoDaCompra("pedido_esquecido")).toBe("pedido");
    expect(acaoDaCompra("a_caminho")).toBe("chegada");
    expect(acaoDaCompra("chegada_atrasada")).toBe("chegada");
    expect(acaoDaCompra("aguardando_medicao")).toBe("aguardando");
    expect(acaoDaCompra("chegou")).toBe(null);
  });
});

describe("resumoDaAbaCompras", () => {
  it("sem compras: tudo zero e sem próxima chegada", () => {
    expect(resumoDaAbaCompras([], [], HOJE)).toEqual({
      total: 0,
      chegaram: 0,
      aCaminho: 0,
      custo: 0,
      comValor: 0,
      proximaChegada: null,
    });
  });

  it("conta as que chegaram, as a caminho (com as atrasadas) e soma o custo em centavos", () => {
    const compras = [
      compra({ nomeMaterial: "Vidro", pedido: "2026-11-20", chegada: "2026-11-29", valor: "28400.00" }),
      compra({ nomeMaterial: "Alumínio", prazoDias: 7, pedido: "2026-12-03", valor: "19800.10" }),
      compra({ nomeMaterial: "Acessórios", prazoDias: 3, pedido: "2026-11-20" }),
      compra({ nomeMaterial: "Ferragens" }),
    ];
    const r = resumoDaAbaCompras(compras, ["chegou", "a_caminho", "chegada_atrasada", "a_pedir"], HOJE);
    expect(r).toMatchObject({ total: 4, chegaram: 1, aCaminho: 2, custo: 4820010, comValor: 2 });
    // A mais cedo entre as que têm pedido e não chegaram (a atrasada vem marcada).
    expect(r.proximaChegada).toEqual({ material: "Acessórios", data: "2026-11-23", atrasada: true });
  });

  it("próxima chegada no futuro não é atrasada; no próprio dia também não", () => {
    const r = resumoDaAbaCompras([compra({ pedido: "2026-11-28" })], ["a_caminho"], HOJE);
    expect(r.proximaChegada).toEqual({ material: "Vidro", data: "2026-12-08", atrasada: false });
  });
});
