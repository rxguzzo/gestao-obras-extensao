import { describe, expect, it } from "vitest";
import { validarObra } from "./validacao";

const CLIENTE = "3f2a9c1e-1111-4222-8333-444455556666";

const valida = {
  clienteId: CLIENTE,
  endereco: "Rua Fictícia, 100 · Centro",
  valor: "48.900,00",
  dataContramarco: "2026-10-28",
  dataMedicao: "2026-11-10",
  dataInicioProducao: "2026-12-01",
  dataEntrega: "2026-12-20",
};

describe("validarObra", () => {
  it("dados válidos: devolve os dados prontos para o banco", () => {
    expect(validarObra(valida)).toEqual({
      ok: true,
      dados: {
        cliente_id: CLIENTE,
        endereco: "Rua Fictícia, 100 · Centro",
        valor_fechado: "48900.00",
        data_contramarco: "2026-10-28",
        data_medicao: "2026-11-10",
        data_inicio_producao: "2026-12-01",
        data_entrega: "2026-12-20",
      },
    });
  });

  it("cliente vazio → erro", () => {
    const r = validarObra({ ...valida, clienteId: "" });
    expect(r).toEqual({ ok: false, erros: { clienteId: "Escolha o cliente." } });
  });

  it("cliente com id fora do formato → mesmo erro", () => {
    const r = validarObra({ ...valida, clienteId: "abc" });
    expect(r).toEqual({ ok: false, erros: { clienteId: "Escolha o cliente." } });
  });

  it("endereço vazio → erro", () => {
    const r = validarObra({ ...valida, endereco: "   " });
    expect(r).toEqual({ ok: false, erros: { endereco: "Informe o endereço da obra." } });
  });

  it("endereço com 200 caracteres é aceito", () => {
    expect(validarObra({ ...valida, endereco: "a".repeat(200) }).ok).toBe(true);
  });

  it("endereço com 201 caracteres → erro", () => {
    const r = validarObra({ ...valida, endereco: "a".repeat(201) });
    expect(r).toEqual({ ok: false, erros: { endereco: "O endereço pode ter no máximo 200 caracteres." } });
  });

  it("tira os espaços das pontas do endereço", () => {
    const r = validarObra({ ...valida, endereco: "  Rua X, 1  " });
    expect(r.ok && r.dados.endereco).toBe("Rua X, 1");
  });

  it("erro do valor aparece no campo valor", () => {
    const r = validarObra({ ...valida, valor: "12.5" });
    expect(r).toEqual({ ok: false, erros: { valor: "Valor inválido. Use vírgula para os centavos." } });
  });

  it("data vazia (opcional) vira null", () => {
    const r = validarObra({ ...valida, dataMedicao: "" });
    expect(r.ok && r.dados.data_medicao).toBeNull();
  });

  // A entrega é o compromisso do contrato: toda obra entra com ela definida.
  it("entrega vazia → erro (é obrigatória)", () => {
    const r = validarObra({ ...valida, dataEntrega: "" });
    expect(r).toEqual({ ok: false, erros: { dataEntrega: "Informe a data de entrega." } });
  });

  it("data inválida → erro no campo da data", () => {
    const r = validarObra({ ...valida, dataMedicao: "2026-02-30" });
    expect(r).toEqual({ ok: false, erros: { dataMedicao: "Data inválida." } });
  });

  it("entrega antes do início da produção → erro na entrega", () => {
    const r = validarObra({ ...valida, dataInicioProducao: "2026-12-01", dataEntrega: "2026-11-30" });
    expect(r).toEqual({
      ok: false,
      erros: { dataEntrega: "A entrega não pode ser antes do início da produção." },
    });
  });

  it("entrega no mesmo dia do início da produção é aceita", () => {
    expect(validarObra({ ...valida, dataInicioProducao: "2026-12-01", dataEntrega: "2026-12-01" }).ok).toBe(true);
  });

  it("entrega sem início da produção é aceita (a regra só vale com as duas)", () => {
    expect(validarObra({ ...valida, dataInicioProducao: "", dataEntrega: "2026-11-30" }).ok).toBe(true);
  });

  it("vários erros de uma vez", () => {
    const r = validarObra({ ...valida, clienteId: "", endereco: "", valor: "" });
    expect(r).toEqual({
      ok: false,
      erros: {
        clienteId: "Escolha o cliente.",
        endereco: "Informe o endereço da obra.",
        valor: "Informe o valor fechado.",
      },
    });
  });
});

describe("validarObra: regras da Tarefa 4c-1", () => {
  it.each(["0", "0,00"])("valor %j → precisa ser maior que zero", (valor) => {
    expect(validarObra({ ...valida, valor })).toEqual({
      ok: false,
      erros: { valor: "O valor fechado precisa ser maior que zero." },
    });
  });

  it("endereço com quebra de linha → erro", () => {
    expect(validarObra({ ...valida, endereco: "Rua A\nCasa 2" })).toEqual({
      ok: false,
      erros: { endereco: "Use apenas uma linha, sem caracteres especiais de controle." },
    });
  });

  it("data fora de 2020–2100 → erro no campo", () => {
    expect(validarObra({ ...valida, dataContramarco: "2019-12-31" })).toEqual({
      ok: false,
      erros: { dataContramarco: "Use uma data entre 2020 e 2100." },
    });
  });

  // Ordem: contramarco ≤ medição ≤ início da produção ≤ entrega. Cada data é
  // comparada com a ANTERIOR que estiver preenchida.
  it("medição antes do contramarco → erro na medição", () => {
    expect(validarObra({ ...valida, dataContramarco: "2026-11-10", dataMedicao: "2026-11-09" })).toEqual({
      ok: false,
      erros: { dataMedicao: "A medição não pode ser antes do contramarco." },
    });
  });

  it("início da produção antes da medição → erro no início", () => {
    expect(validarObra({ ...valida, dataMedicao: "2026-11-10", dataInicioProducao: "2026-11-09" })).toEqual({
      ok: false,
      erros: { dataInicioProducao: "O início da produção não pode ser antes da medição." },
    });
  });

  it("sem medição: início comparado com o contramarco", () => {
    const r = validarObra({ ...valida, dataContramarco: "2026-11-10", dataMedicao: "", dataInicioProducao: "2026-11-09" });
    expect(r).toEqual({
      ok: false,
      erros: { dataInicioProducao: "O início da produção não pode ser antes do contramarco." },
    });
  });

  it("só contramarco e entrega: entrega comparada com o contramarco", () => {
    const r = validarObra({
      ...valida,
      dataContramarco: "2026-12-21",
      dataMedicao: "",
      dataInicioProducao: "",
      dataEntrega: "2026-12-20",
    });
    expect(r).toEqual({ ok: false, erros: { dataEntrega: "A entrega não pode ser antes do contramarco." } });
  });

  it("datas iguais são aceitas (mesmo dia)", () => {
    const r = validarObra({
      ...valida,
      dataContramarco: "2026-12-01",
      dataMedicao: "2026-12-01",
      dataInicioProducao: "2026-12-01",
      dataEntrega: "2026-12-01",
    });
    expect(r.ok).toBe(true);
  });
});
