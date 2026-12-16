import { describe, expect, it } from "vitest";
import { estadoDaCompra, ROTULO_ESTADO } from "./estado";

const HOJE = "2026-11-18";
const SEM = { pedido: null, chegada: null };

// Etapa em que o pedido já está liberado: os estados de sempre.
const PLANEJAMENTO = "planejamento_compras";

describe("estadoDaCompra", () => {
  it("sem pedido e data de iniciar no futuro → a_pedir", () => {
    expect(estadoDaCompra(SEM, 10, "2026-11-25", HOJE, PLANEJAMENTO)).toBe("a_pedir");
  });

  it("no próprio dia da data de iniciar ainda é a_pedir", () => {
    expect(estadoDaCompra(SEM, 10, HOJE, HOJE, PLANEJAMENTO)).toBe("a_pedir");
  });

  it("um dia depois da data de iniciar, sem pedido → pedido_esquecido", () => {
    expect(estadoDaCompra(SEM, 10, "2026-11-17", HOJE, PLANEJAMENTO)).toBe("pedido_esquecido");
  });

  it("compra sem data (sem início da produção e sem ajuste) → a_pedir", () => {
    expect(estadoDaCompra(SEM, 10, null, HOJE, PLANEJAMENTO)).toBe("a_pedir");
  });

  it("com pedido, antes da chegada prevista → a_caminho", () => {
    expect(estadoDaCompra({ pedido: "2026-11-15", chegada: null }, 7, "2026-11-10", HOJE, PLANEJAMENTO)).toBe("a_caminho");
  });

  it("pedido + prazo = hoje ainda é a_caminho", () => {
    expect(estadoDaCompra({ pedido: "2026-11-11", chegada: null }, 7, "2026-11-10", HOJE, PLANEJAMENTO)).toBe("a_caminho");
  });

  it("pedido + prazo < hoje → chegada_atrasada", () => {
    expect(estadoDaCompra({ pedido: "2026-11-10", chegada: null }, 7, "2026-11-10", HOJE, PLANEJAMENTO)).toBe("chegada_atrasada");
  });

  it("prazo 0 (pronta entrega): pedido hoje → a_caminho; pedido ontem → chegada_atrasada", () => {
    expect(estadoDaCompra({ pedido: HOJE, chegada: null }, 0, null, HOJE, PLANEJAMENTO)).toBe("a_caminho");
    expect(estadoDaCompra({ pedido: "2026-11-17", chegada: null }, 0, null, HOJE, PLANEJAMENTO)).toBe("chegada_atrasada");
  });

  it("com chegada → chegou (mesmo se chegou tarde)", () => {
    expect(estadoDaCompra({ pedido: "2026-11-01", chegada: "2026-11-17" }, 3, "2026-10-20", HOJE, PLANEJAMENTO)).toBe("chegou");
  });

  it("pedido esquecido vira a_caminho depois do pedido (a data de iniciar não importa mais)", () => {
    expect(estadoDaCompra({ pedido: HOJE, chegada: null }, 10, "2026-11-01", HOJE, PLANEJAMENTO)).toBe("a_caminho");
  });
});

// Tarefa 6b: antes de Planejamento e compras o pedido não pode ser feito.
describe("estadoDaCompra: aguardando medição", () => {
  const ONTEM = "2026-11-17";
  const SEM_PEDIDO = { pedido: null, chegada: null };

  it("obra em Medição, sem pedido, com a data de iniciar ontem → aguardando_medicao (não esquecido)", () => {
    expect(estadoDaCompra(SEM_PEDIDO, 10, ONTEM, HOJE, "medicao")).toBe("aguardando_medicao");
  });

  it("a mesma compra com a obra em Planejamento → pedido_esquecido (volta ao cálculo normal)", () => {
    expect(estadoDaCompra(SEM_PEDIDO, 10, ONTEM, HOJE, "planejamento_compras")).toBe("pedido_esquecido");
  });

  it("em Contramarco também; com data futura ou sem data, idem", () => {
    expect(estadoDaCompra(SEM_PEDIDO, 10, "2026-12-01", HOJE, "contramarco")).toBe("aguardando_medicao");
    expect(estadoDaCompra(SEM_PEDIDO, 10, null, HOJE, "medicao")).toBe("aguardando_medicao");
  });

  it("compra com pedido feito antes da regra continua com o estado de hoje", () => {
    expect(estadoDaCompra({ pedido: "2026-11-15", chegada: null }, 7, ONTEM, HOJE, "medicao")).toBe("a_caminho");
    expect(estadoDaCompra({ pedido: "2026-11-01", chegada: null }, 7, ONTEM, HOJE, "medicao")).toBe("chegada_atrasada");
    expect(estadoDaCompra({ pedido: "2026-11-01", chegada: "2026-11-05" }, 7, ONTEM, HOJE, "contramarco")).toBe("chegou");
  });

  it("rótulo", () => {
    expect(ROTULO_ESTADO.aguardando_medicao).toBe("Aguardando medição");
  });
});
