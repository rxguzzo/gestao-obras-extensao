import { describe, expect, it } from "vitest";
import { ETAPAS, ehEtapa, numeroEtapa, proximaEtapa, rotuloEtapa, situacaoDaEtapa } from "./etapas";

describe("ETAPAS", () => {
  it("tem as 7 etapas na ordem do fluxo da obra", () => {
    expect(ETAPAS.map((e) => e.id)).toEqual([
      "contramarco",
      "medicao",
      "planejamento_compras",
      "producao",
      "entrega",
      "instalacao",
      "concluida",
    ]);
  });
});

describe("rotuloEtapa", () => {
  it("devolve o rótulo em português", () => {
    expect(rotuloEtapa("medicao")).toBe("Medição técnica");
    expect(rotuloEtapa("planejamento_compras")).toBe("Planejamento e compras");
    expect(rotuloEtapa("concluida")).toBe("Concluída");
  });
});

describe("numeroEtapa", () => {
  it("contramarco é a 1ª e concluída é a 7ª", () => {
    expect(numeroEtapa("contramarco")).toBe(1);
    expect(numeroEtapa("producao")).toBe(4);
    expect(numeroEtapa("concluida")).toBe(7);
  });
});

describe("ehEtapa", () => {
  it("reconhece uma etapa da lista", () => {
    expect(ehEtapa("entrega")).toBe(true);
  });

  // Valores que chegam do banco ou do navegador são só texto; esta função
  // confere se o texto é mesmo uma das 7 etapas antes de usá-lo.
  it("recusa texto fora da lista (inclusive com maiúscula)", () => {
    expect(ehEtapa("Entrega")).toBe(false);
    expect(ehEtapa("")).toBe(false);
  });
});

describe("proximaEtapa", () => {
  it("percorre o fluxo inteiro, uma etapa por vez", () => {
    expect(proximaEtapa("contramarco")).toBe("medicao");
    expect(proximaEtapa("medicao")).toBe("planejamento_compras");
    expect(proximaEtapa("planejamento_compras")).toBe("producao");
    expect(proximaEtapa("producao")).toBe("entrega");
    expect(proximaEtapa("entrega")).toBe("instalacao");
    expect(proximaEtapa("instalacao")).toBe("concluida");
  });

  it("concluída não avança (devolve null)", () => {
    expect(proximaEtapa("concluida")).toBeNull();
  });
});

describe("situacaoDaEtapa", () => {
  it("na primeira etapa: ela é a atual e as outras são futuras", () => {
    expect(situacaoDaEtapa("contramarco", "contramarco")).toBe("atual");
    expect(situacaoDaEtapa("medicao", "contramarco")).toBe("futura");
    expect(situacaoDaEtapa("concluida", "contramarco")).toBe("futura");
  });

  it("no meio do fluxo: anteriores concluídas, posteriores futuras", () => {
    expect(situacaoDaEtapa("contramarco", "producao")).toBe("concluida");
    expect(situacaoDaEtapa("planejamento_compras", "producao")).toBe("concluida");
    expect(situacaoDaEtapa("producao", "producao")).toBe("atual");
    expect(situacaoDaEtapa("entrega", "producao")).toBe("futura");
  });

  it("obra concluída: todas as anteriores concluídas e a última é a atual", () => {
    expect(situacaoDaEtapa("instalacao", "concluida")).toBe("concluida");
    expect(situacaoDaEtapa("concluida", "concluida")).toBe("atual");
  });
});
