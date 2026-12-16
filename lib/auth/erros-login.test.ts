import { describe, expect, it } from "vitest";
import { ERRO_CREDENCIAIS, ERRO_GENERICO, ERRO_MUITAS_TENTATIVAS, MENSAGEM_LINK_ENVIADO, mensagemDoErroDeLogin, mensagemDoErroDeSenha } from "./erros-login";

describe("mensagemDoErroDeLogin", () => {
  it("credenciais inválidas → E-mail ou senha incorretos.", () => {
    expect(mensagemDoErroDeLogin({ code: "invalid_credentials", status: 400 })).toBe("E-mail ou senha incorretos.");
    expect(ERRO_CREDENCIAIS).toBe("E-mail ou senha incorretos.");
  });

  // Estes códigos diriam que o e-mail EXISTE (ou não). A tela responde igual
  // a uma senha errada, para não ajudar quem tenta descobrir quem tem conta.
  it.each(["email_not_confirmed", "user_not_found", "user_banned", "validation_failed", "email_address_invalid"])(
    "%s → a mesma mensagem da senha errada (não revela se o e-mail existe)",
    (code) => {
      expect(mensagemDoErroDeLogin({ code, status: 400 })).toBe(ERRO_CREDENCIAIS);
    },
  );

  it.each([
    { code: "over_request_rate_limit", status: 429 },
    { code: "over_email_send_rate_limit", status: 429 },
    { code: undefined, status: 429 },
  ])("muitas tentativas (%o) → Muitas tentativas…", (erro) => {
    expect(mensagemDoErroDeLogin(erro)).toBe("Muitas tentativas. Espere alguns minutos e tente de novo.");
    expect(ERRO_MUITAS_TENTATIVAS).toBe("Muitas tentativas. Espere alguns minutos e tente de novo.");
  });

  it("erro desconhecido → mensagem genérica em português, sem o texto original", () => {
    const mensagem = mensagemDoErroDeLogin({ code: "unexpected_failure", status: 500, message: "Database error querying schema" });
    expect(mensagem).toBe(ERRO_GENERICO);
    expect(mensagem).not.toContain("Database");
  });

  it("sem código e sem status (ex.: falha de rede) → genérica", () => {
    expect(mensagemDoErroDeLogin({})).toBe(ERRO_GENERICO);
  });

  it("a genérica é em português", () => {
    expect(ERRO_GENERICO).toBe("Não foi possível entrar agora. Tente de novo em instantes.");
  });
});

describe("mensagemDoErroDeSenha", () => {
  it("senha vazada (weak_password) → pede outra", () => {
    expect(mensagemDoErroDeSenha({ code: "weak_password", status: 422 })).toBe(
      "Esta senha é fraca ou apareceu em vazamentos conhecidos. Escolha outra.",
    );
  });

  it("igual à anterior → pede uma diferente", () => {
    expect(mensagemDoErroDeSenha({ code: "same_password", status: 422 })).toBe(
      "Use uma senha diferente da anterior.",
    );
  });

  it("limite (429) → Muitas tentativas…", () => {
    expect(mensagemDoErroDeSenha({ status: 429 })).toBe(ERRO_MUITAS_TENTATIVAS);
  });

  it("sessão vencida → pede um link novo", () => {
    expect(mensagemDoErroDeSenha({ code: "session_not_found", status: 403 })).toBe(
      "O link venceu. Peça um novo em “Esqueci minha senha”.",
    );
  });

  it("desconhecido → genérica de senha, sem o texto original", () => {
    const m = mensagemDoErroDeSenha({ code: "unexpected_failure", status: 500, message: "boom" });
    expect(m).toBe("Não foi possível salvar a senha agora. Tente de novo em instantes.");
  });
});

describe("MENSAGEM_LINK_ENVIADO", () => {
  it("é neutra: não diz se a conta existe", () => {
    expect(MENSAGEM_LINK_ENVIADO).toBe(
      "Se o e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Confira também a caixa de spam.",
    );
  });
});
