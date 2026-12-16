import { describe, expect, it } from "vitest";
import { validarCliente } from "./validacao";

const valido = { nome: "Cliente Fictício", telefone: "(11) 99999-9999", observacoes: "Prefere contato à tarde." };

describe("validarCliente", () => {
  it("dados válidos: devolve os dados limpos", () => {
    expect(validarCliente(valido)).toEqual({
      ok: true,
      dados: { nome: "Cliente Fictício", telefone: "11999999999", observacoes: "Prefere contato à tarde." },
    });
  });

  it("nome vazio → erro", () => {
    const resultado = validarCliente({ ...valido, nome: "" });
    expect(resultado).toEqual({ ok: false, erros: { nome: "Informe o nome do cliente." } });
  });

  it("nome só com espaços → erro", () => {
    const resultado = validarCliente({ ...valido, nome: "   " });
    expect(resultado).toEqual({ ok: false, erros: { nome: "Informe o nome do cliente." } });
  });

  it("nome com 120 caracteres é aceito (limite exato)", () => {
    const resultado = validarCliente({ ...valido, nome: "a".repeat(120) });
    expect(resultado.ok).toBe(true);
  });

  it("nome com 121 caracteres → erro", () => {
    const resultado = validarCliente({ ...valido, nome: "a".repeat(121) });
    expect(resultado).toEqual({ ok: false, erros: { nome: "O nome pode ter no máximo 120 caracteres." } });
  });

  // Os espaços das pontas são removidos ANTES de contar o tamanho.
  it("tira os espaços das pontas do nome", () => {
    const resultado = validarCliente({ ...valido, nome: "  Cliente Fictício  " });
    expect(resultado.ok && resultado.dados.nome).toBe("Cliente Fictício");
  });

  it("observações vazias viram null", () => {
    const resultado = validarCliente({ ...valido, observacoes: "  " });
    expect(resultado.ok && resultado.dados.observacoes).toBeNull();
  });

  it("observações com 1001 caracteres → erro", () => {
    const resultado = validarCliente({ ...valido, observacoes: "a".repeat(1001) });
    expect(resultado).toEqual({
      ok: false,
      erros: { observacoes: "As observações podem ter no máximo 1000 caracteres." },
    });
  });

  it("telefone vazio vira null", () => {
    const resultado = validarCliente({ ...valido, telefone: "" });
    expect(resultado.ok && resultado.dados.telefone).toBeNull();
  });

  it("vários erros de uma vez: mostra todos, não só o primeiro", () => {
    const resultado = validarCliente({ nome: "", telefone: "123", observacoes: "" });
    expect(resultado).toEqual({
      ok: false,
      erros: { nome: "Informe o nome do cliente.", telefone: "Telefone inválido. Use DDD + número." },
    });
  });
});

describe("validarCliente: campos de uma linha", () => {
  it("nome com quebra de linha → erro", () => {
    const r = validarCliente({ ...valido, nome: "Cliente\nFictício" });
    expect(r).toEqual({ ok: false, erros: { nome: "Use apenas uma linha, sem caracteres especiais de controle." } });
  });

  // Observações são um <textarea>: quebra de linha ali é normal.
  it("observações com quebra de linha continuam válidas", () => {
    expect(validarCliente({ ...valido, observacoes: "Linha 1\nLinha 2" }).ok).toBe(true);
  });
});
