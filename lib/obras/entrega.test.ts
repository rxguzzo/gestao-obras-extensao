import { describe, expect, it } from "vitest";
import { precisaConfirmarEntrega } from "./entrega";

const HOJE = "2026-11-16";

describe("precisaConfirmarEntrega", () => {
  it("entrega antes de hoje, sem confirmação → precisa confirmar", () => {
    expect(precisaConfirmarEntrega("2026-11-15", HOJE, false)).toBe(true);
  });

  it("entrega antes de hoje, já confirmada → não precisa", () => {
    expect(precisaConfirmarEntrega("2026-11-15", HOJE, true)).toBe(false);
  });

  it("entrega hoje → não precisa", () => {
    expect(precisaConfirmarEntrega("2026-11-16", HOJE, false)).toBe(false);
  });

  it("entrega amanhã → não precisa", () => {
    expect(precisaConfirmarEntrega("2026-11-17", HOJE, false)).toBe(false);
  });
});
