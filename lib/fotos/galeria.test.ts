import { describe, expect, it } from "vitest";
import {
  FOTOS_POR_PAGINA,
  contagemPorEtapa,
  hrefDaGaleria,
  lerFiltroDeEtapa,
  lerPagina,
  ordenarFotos,
  paginar,
  type FotoDaGaleria,
} from "./galeria";

function foto(id: string, etapa: FotoDaGaleria["etapa"], registradaEm: string, criadoEm: string): FotoDaGaleria {
  return { id, etapa, registradaEm, criadoEm, capa: false };
}

describe("lerFiltroDeEtapa (?etapa= da aba Fotos)", () => {
  it("aceita só as 7 etapas do sistema", () => {
    expect(lerFiltroDeEtapa("producao")).toBe("producao");
    expect(lerFiltroDeEtapa("medicao")).toBe("medicao");
  });
  it("sem parâmetro, vazio ou desconhecido: Todas (null)", () => {
    expect(lerFiltroDeEtapa(undefined)).toBeNull();
    expect(lerFiltroDeEtapa("")).toBeNull();
    expect(lerFiltroDeEtapa("PRODUCAO")).toBeNull();
    expect(lerFiltroDeEtapa("pintura")).toBeNull();
  });
  it("parâmetro repetido usa o primeiro", () => {
    expect(lerFiltroDeEtapa(["entrega", "producao"])).toBe("entrega");
  });
});

describe("lerPagina (?pagina=)", () => {
  it("aceita inteiros a partir de 1", () => {
    expect(lerPagina("1")).toBe(1);
    expect(lerPagina("3")).toBe(3);
  });
  it("qualquer outra coisa vira 1", () => {
    for (const valor of [undefined, "", "0", "-2", "1.5", "abc", "2e3", " 2"]) expect(lerPagina(valor)).toBe(1);
  });
  it("repetido usa o primeiro", () => {
    expect(lerPagina(["2", "5"])).toBe(2);
  });
});

describe("ordenarFotos", () => {
  it("mais recentes primeiro; no mesmo dia, a enviada por último; depois o id", () => {
    const fotos = [
      foto("a", "medicao", "2026-11-14", "2026-11-14T10:00:00Z"),
      foto("b", "instalacao", "2026-12-15", "2026-12-15T10:00:00Z"),
      foto("c", "instalacao", "2026-12-15", "2026-12-15T12:00:00Z"),
      foto("e", "producao", "2026-12-01", "2026-12-01T09:00:00Z"),
      foto("d", "producao", "2026-12-01", "2026-12-01T09:00:00Z"),
    ];
    expect(ordenarFotos(fotos).map((f) => f.id)).toEqual(["c", "b", "d", "e", "a"]);
  });
  it("não muda a lista recebida", () => {
    const fotos = [foto("a", "medicao", "2026-11-14", "x"), foto("b", "medicao", "2026-12-14", "x")];
    ordenarFotos(fotos);
    expect(fotos[0].id).toBe("a");
  });
});

describe("contagemPorEtapa", () => {
  it("só as etapas que têm foto, na ordem do fluxo, com a contagem", () => {
    const fotos = [
      foto("1", "instalacao", "2026-12-15", "x"),
      foto("2", "contramarco", "2026-11-03", "x"),
      foto("3", "instalacao", "2026-12-12", "x"),
      foto("4", "producao", "2026-12-01", "x"),
    ];
    expect(contagemPorEtapa(fotos)).toEqual([
      { etapa: "contramarco", rotulo: "Contramarco", total: 1 },
      { etapa: "producao", rotulo: "Produção", total: 1 },
      { etapa: "instalacao", rotulo: "Instalação", total: 2 },
    ]);
  });
  it("sem fotos: lista vazia", () => {
    expect(contagemPorEtapa([])).toEqual([]);
  });
});

describe("paginar", () => {
  const itens = Array.from({ length: 14 }, (_, i) => i);
  it("12 por página", () => {
    expect(FOTOS_POR_PAGINA).toBe(12);
    expect(paginar(itens, 1)).toEqual({ itens: itens.slice(0, 12), pagina: 1, totalPaginas: 2, inicio: 0 });
    expect(paginar(itens, 2)).toEqual({ itens: [12, 13], pagina: 2, totalPaginas: 2, inicio: 12 });
  });
  it("página depois da última vira a última", () => {
    expect(paginar(itens, 9).pagina).toBe(2);
  });
  it("lista vazia: página 1 de 1", () => {
    expect(paginar([], 3)).toEqual({ itens: [], pagina: 1, totalPaginas: 1, inicio: 0 });
  });
});

describe("hrefDaGaleria", () => {
  it("aba Fotos com o filtro e a página (a 1 fica sem parâmetro)", () => {
    expect(hrefDaGaleria("abc", null, 1)).toBe("/obras/abc?aba=fotos");
    expect(hrefDaGaleria("abc", "producao", 1)).toBe("/obras/abc?aba=fotos&etapa=producao");
    expect(hrefDaGaleria("abc", null, 2)).toBe("/obras/abc?aba=fotos&pagina=2");
    expect(hrefDaGaleria("abc", "medicao", 3)).toBe("/obras/abc?aba=fotos&etapa=medicao&pagina=3");
  });
  it("faixa de confirmação e âncora (depois de uma ação)", () => {
    expect(hrefDaGaleria("abc", "medicao", 2, "fotos", { fotos: "1" })).toBe(
      "/obras/abc?aba=fotos&etapa=medicao&pagina=2&fotos=1#fotos",
    );
  });
});
