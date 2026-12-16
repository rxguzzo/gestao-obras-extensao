import { describe, expect, it } from "vitest";
import { formatarPrazo } from "./prazo";

describe("formatarPrazo", () => {
  // 0 = o material está disponível na hora: no setor isso se chama
  // "pronta entrega" ("sem prazo" pareceria prazo desconhecido).
  it("0 → Pronta entrega", () => {
    expect(formatarPrazo(0)).toBe("Pronta entrega");
  });

  it("1 → 1 dia (singular)", () => {
    expect(formatarPrazo(1)).toBe("1 dia");
  });

  it.each([
    [2, "2 dias"],
    [10, "10 dias"],
    [365, "365 dias"],
  ])("%i → %s", (dias, esperado) => {
    expect(formatarPrazo(dias)).toBe(esperado);
  });
});
