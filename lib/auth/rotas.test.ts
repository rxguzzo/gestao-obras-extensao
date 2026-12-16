import { describe, expect, it } from "vitest";
import { deveRedirecionarParaInicio, deveRedirecionarParaLogin } from "./rotas";

// Teste de regressão do fluxo crítico "quem não está logado vai para o /login".
// Se alguém mudar a lista de rotas públicas por engano, estes testes quebram.

describe("deveRedirecionarParaLogin", () => {
  it("sem login em / → redireciona", () => {
    expect(deveRedirecionarParaLogin("/", false)).toBe(true);
  });

  it("sem login em /clientes → redireciona", () => {
    expect(deveRedirecionarParaLogin("/clientes", false)).toBe(true);
  });

  it("sem login em /login → não redireciona", () => {
    expect(deveRedirecionarParaLogin("/login", false)).toBe(false);
  });

  it("sem login em /api/health → não redireciona", () => {
    expect(deveRedirecionarParaLogin("/api/health", false)).toBe(false);
  });

  it("com login em / → não redireciona", () => {
    expect(deveRedirecionarParaLogin("/", true)).toBe(false);
  });

  // Caso de borda: a comparação precisa ser exata. Se alguém trocar por
  // startsWith("/login"), uma rota como /login-falso viraria pública sem querer.
  // Sessão 2: o link do e-mail chega SEM login (o /auth/confirmar é que cria
  // a sessão), e quem esqueceu a senha também não está logado.
  it("sem login em /auth/confirmar → não redireciona", () => {
    expect(deveRedirecionarParaLogin("/auth/confirmar", false)).toBe(false);
  });

  it("sem login em /esqueci-senha → não redireciona", () => {
    expect(deveRedirecionarParaLogin("/esqueci-senha", false)).toBe(false);
  });

  // /definir-senha precisa da sessão criada pelo link: continua protegida.
  it("sem login em /definir-senha → redireciona", () => {
    expect(deveRedirecionarParaLogin("/definir-senha", false)).toBe(true);
  });

  it("sem login em /auth/confirmar/x → redireciona (comparação exata)", () => {
    expect(deveRedirecionarParaLogin("/auth/confirmar/x", false)).toBe(true);
  });

  it("sem login em /login-falso → redireciona", () => {
    expect(deveRedirecionarParaLogin("/login-falso", false)).toBe(true);
  });
});

describe("deveRedirecionarParaInicio", () => {
  it("com login em /login → redireciona para /", () => {
    expect(deveRedirecionarParaInicio("/login", true)).toBe(true);
  });

  it("sem login em /login → não redireciona (precisa ver o formulário)", () => {
    expect(deveRedirecionarParaInicio("/login", false)).toBe(false);
  });

  it("com login em / → não redireciona", () => {
    expect(deveRedirecionarParaInicio("/", true)).toBe(false);
  });

  // Logado e com um link novo: o /auth/confirmar troca a sessão, não manda
  // para o Início. E quem caiu em "link vencido" logado precisa ler o aviso.
  it("com login em /auth/confirmar → não redireciona", () => {
    expect(deveRedirecionarParaInicio("/auth/confirmar", true)).toBe(false);
  });

  it("com login em /esqueci-senha → não redireciona", () => {
    expect(deveRedirecionarParaInicio("/esqueci-senha", true)).toBe(false);
  });
});
