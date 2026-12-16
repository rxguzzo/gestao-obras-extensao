import { describe, expect, it } from "vitest";
import { filtrarClientes } from "./busca";

// O telefone vem do banco só com os dígitos (ver lib/clientes/telefone.ts).
const ana = { id: "1", nome: "Ana Lúcia Ferreira", telefone: "11995678905" };
const joao = { id: "2", nome: "João Ribeiro", telefone: "1133334444" };
const semTelefone = { id: "3", nome: "Mariana Conceição", telefone: null };
const lista = [ana, joao, semTelefone];
const busca = (q: string) => filtrarClientes(lista, q).map((cliente) => cliente.id);

describe("filtrarClientes", () => {
  it("busca vazia (ou só com espaços e pontuação): todos, na mesma ordem", () => {
    expect(busca("")).toEqual(["1", "2", "3"]);
    expect(busca("  , . ")).toEqual(["1", "2", "3"]);
  });

  it("nome sem acento acha o nome com acento", () => {
    expect(busca("lucia")).toEqual(["1"]);
    expect(busca("conceicao")).toEqual(["3"]);
  });

  it("nome com acento e sem diferença de maiúsculas", () => {
    expect(busca("LÚCIA")).toEqual(["1"]);
    expect(busca("joão")).toEqual(["2"]);
  });

  it("parte do nome: \"ana\" acha Ana e Mariana", () => {
    expect(busca("ana")).toEqual(["1", "3"]);
  });

  it("palavras em qualquer ordem; todas precisam aparecer", () => {
    expect(busca("ferreira ana")).toEqual(["1"]);
    expect(busca("ana ribeiro")).toEqual([]);
  });

  it("telefone só com dígitos", () => {
    expect(busca("99567")).toEqual(["1"]);
    expect(busca("33334444")).toEqual(["2"]);
  });

  it("telefone formatado: compara só os dígitos", () => {
    expect(busca("(11) 99567")).toEqual(["1"]);
    expect(busca("(11) 99567-8905")).toEqual(["1"]);
    expect(busca("3333-4444")).toEqual(["2"]);
  });

  it("nome e telefone juntos", () => {
    expect(busca("ana 99567")).toEqual(["1"]);
    expect(busca("joao 99567")).toEqual([]);
  });

  it("cliente sem telefone não quebra e não acha por número", () => {
    expect(busca("11")).toEqual(["1", "2"]);
  });

  it("busca que não acha nada: lista vazia", () => {
    expect(busca("zzz")).toEqual([]);
    expect(busca("00000")).toEqual([]);
  });
});
