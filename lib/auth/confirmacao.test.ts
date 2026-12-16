import { describe, expect, it } from "vitest";
import { lerParametrosConfirmacao, podeDefinirSenha } from "./confirmacao";

const p = (q: string) => new URLSearchParams(q);

describe("lerParametrosConfirmacao", () => {
  it("convite válido", () => {
    expect(lerParametrosConfirmacao(p("token_hash=abc_123-X&type=invite"))).toEqual({
      tokenHash: "abc_123-X",
      tipo: "invite",
    });
  });

  it("recuperação válida", () => {
    expect(lerParametrosConfirmacao(p("token_hash=abc&type=recovery"))?.tipo).toBe("recovery");
  });

  it.each([
    ["sem token", "type=invite"],
    ["sem tipo", "token_hash=abc"],
    ["token vazio", "token_hash=&type=invite"],
    ["tipo não aceito (troca de e-mail)", "token_hash=abc&type=email_change"],
    ["tipo não aceito (signup)", "token_hash=abc&type=signup"],
    ["token com caracteres estranhos", "token_hash=ab%20c&type=invite"],
    ["token longo demais", `token_hash=${"a".repeat(201)}&type=invite`],
  ])("%s → null", (_nome, q) => {
    expect(lerParametrosConfirmacao(p(q))).toBeNull();
  });

  it("parâmetro repetido usa o primeiro", () => {
    expect(lerParametrosConfirmacao(p("token_hash=abc&type=recovery&type=invite"))?.tipo).toBe("recovery");
  });

  it("ignora qualquer ?next= (sem redirecionamento aberto)", () => {
    expect(lerParametrosConfirmacao(p("token_hash=abc&type=invite&next=https://x.com"))).toEqual({
      tokenHash: "abc",
      tipo: "invite",
    });
  });
});

describe("podeDefinirSenha", () => {
  const agora = 2_000_000_000;

  it("sessão de recuperação de agora → pode", () => {
    expect(podeDefinirSenha([{ method: "recovery", timestamp: agora - 10 }], agora)).toBe(true);
  });

  it("sessão de convite de 59 min atrás → pode", () => {
    expect(podeDefinirSenha([{ method: "invite", timestamp: agora - 3540 }], agora)).toBe(true);
  });

  it("otp também vale (o Supabase pode gravar assim)", () => {
    expect(podeDefinirSenha([{ method: "otp", timestamp: agora - 5 }], agora)).toBe(true);
  });

  it("exatamente 1 hora → pode; 1 hora e 1 segundo → não", () => {
    expect(podeDefinirSenha([{ method: "recovery", timestamp: agora - 3600 }], agora)).toBe(true);
    expect(podeDefinirSenha([{ method: "recovery", timestamp: agora - 3601 }], agora)).toBe(false);
  });

  it("login por senha → não pode", () => {
    expect(podeDefinirSenha([{ method: "password", timestamp: agora - 5 }], agora)).toBe(false);
  });

  it("formato antigo (lista de textos, sem horário) → não pode", () => {
    expect(podeDefinirSenha(["recovery"], agora)).toBe(false);
  });

  it.each([[undefined], [null], ["recovery"], [[]], [[{ method: "recovery" }]], [[{ method: "recovery", timestamp: "x" }]]])(
    "valor estranho %j → não pode",
    (amr) => {
      expect(podeDefinirSenha(amr, agora)).toBe(false);
    },
  );

  it("horário no futuro além da folga de relógio → não pode", () => {
    expect(podeDefinirSenha([{ method: "recovery", timestamp: agora + 120 }], agora)).toBe(false);
  });

  it("basta uma entrada válida entre várias", () => {
    expect(
      podeDefinirSenha(
        [
          { method: "password", timestamp: agora - 10 },
          { method: "recovery", timestamp: agora - 10 },
        ],
        agora,
      ),
    ).toBe(true);
  });
});
