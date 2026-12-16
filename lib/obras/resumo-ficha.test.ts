import { describe, expect, it } from "vitest";
import { resumoDaEntrega } from "./resumo-ficha";

const HOJE = "2026-11-14";

describe("resumoDaEntrega", () => {
  const obra = (extra: { dataEntrega?: string; dataEntregaReal?: string | null } = {}) => ({
    dataEntrega: "2026-12-15",
    dataEntregaReal: null,
    ...extra,
  });

  it("faltam N dias / falta 1 dia / entrega hoje", () => {
    expect(resumoDaEntrega(obra(), HOJE)).toEqual({ texto: "faltam 31 dias", tom: "neutro" });
    expect(resumoDaEntrega(obra({ dataEntrega: "2026-11-15" }), HOJE)).toEqual({ texto: "falta 1 dia", tom: "neutro" });
    expect(resumoDaEntrega(obra({ dataEntrega: HOJE }), HOJE)).toEqual({ texto: "entrega hoje", tom: "warning" });
  });

  it("atrasada há N dias (danger)", () => {
    expect(resumoDaEntrega(obra({ dataEntrega: "2026-11-11" }), HOJE)).toEqual({
      texto: "atrasada há 3 dias",
      tom: "danger",
    });
    expect(resumoDaEntrega(obra({ dataEntrega: "2026-11-13" }), HOJE).texto).toBe("atrasada há 1 dia");
  });

  it("entregue: a comparação com o contrato (mesma regra da 4c-3)", () => {
    expect(resumoDaEntrega(obra({ dataEntregaReal: "2026-12-13" }), HOJE)).toEqual({
      texto: "Entregue em 13/12 (2 dias antes do prazo)",
      tom: "success",
    });
  });
});

