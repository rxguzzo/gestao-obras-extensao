import { describe, expect, it } from "vitest";
import { colunasQueMudaram, compararComPlanejado, datasRealizadasAoMudar, validarDatasRealizadas } from "./realizado";

const HOJE = "2026-11-17";
const VAZIAS = { dataInicioProducaoReal: null, dataEntregaReal: null };

describe("datasRealizadasAoMudar (gravadas junto com a etapa)", () => {
  it("Planejamento → Produção: início realizado = hoje", () => {
    expect(datasRealizadasAoMudar("producao", VAZIAS, HOJE)).toEqual({
      dataInicioProducaoReal: HOJE,
      dataEntregaReal: null,
    });
  });

  it("Produção → Entrega: nada muda", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: null };
    expect(datasRealizadasAoMudar("entrega", atuais, HOJE)).toEqual(atuais);
  });

  it("Entrega → Instalação: entrega realizada = hoje, início mantido", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: null };
    expect(datasRealizadasAoMudar("instalacao", atuais, HOJE)).toEqual({
      dataInicioProducaoReal: "2026-11-10",
      dataEntregaReal: HOJE,
    });
  });

  it("Corrigir para frente passando por Produção e Instalação: as duas = hoje", () => {
    expect(datasRealizadasAoMudar("concluida", VAZIAS, HOJE)).toEqual({
      dataInicioProducaoReal: HOJE,
      dataEntregaReal: HOJE,
    });
  });

  it("para frente não sobrescreve uma data já registrada", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-14" };
    expect(datasRealizadasAoMudar("concluida", atuais, HOJE)).toEqual(atuais);
  });

  it("para trás antes da Instalação: limpa só a entrega realizada", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-14" };
    expect(datasRealizadasAoMudar("entrega", atuais, HOJE)).toEqual({
      dataInicioProducaoReal: "2026-11-10",
      dataEntregaReal: null,
    });
  });

  it("para trás antes da Produção: limpa as duas", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-14" };
    expect(datasRealizadasAoMudar("planejamento_compras", atuais, HOJE)).toEqual(VAZIAS);
  });

  it("antes da Produção, nas duas direções, fica tudo vazio", () => {
    expect(datasRealizadasAoMudar("medicao", VAZIAS, HOJE)).toEqual(VAZIAS);
    expect(datasRealizadasAoMudar("contramarco", VAZIAS, HOJE)).toEqual(VAZIAS);
  });
});

describe("validarDatasRealizadas (formulário da obra)", () => {
  const entrada = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-14" };
  const MEDICAO = "2026-11-05";

  it("antes da Produção: ignora o que vier (fica tudo vazio)", () => {
    expect(validarDatasRealizadas(entrada, "planejamento_compras", MEDICAO, HOJE)).toEqual({
      ok: true,
      dados: { data_inicio_producao_real: null, data_entrega_real: null },
    });
  });

  it("em Produção: grava só o início; a entrega é ignorada", () => {
    expect(validarDatasRealizadas(entrada, "producao", MEDICAO, HOJE)).toEqual({
      ok: true,
      dados: { data_inicio_producao_real: "2026-11-10", data_entrega_real: null },
    });
  });

  it("em Instalação: grava as duas", () => {
    expect(validarDatasRealizadas(entrada, "instalacao", MEDICAO, HOJE)).toEqual({
      ok: true,
      dados: { data_inicio_producao_real: "2026-11-10", data_entrega_real: "2026-11-14" },
    });
  });

  it("vazia na etapa que exige → erro com o caminho", () => {
    const r = validarDatasRealizadas({ dataInicioProducaoReal: "", dataEntregaReal: "" }, "instalacao", MEDICAO, HOJE);
    expect(r).toEqual({
      ok: false,
      erros: {
        dataInicioProducaoReal:
          "A produção já começou: a data não pode ficar vazia. Para mudar isso, volte a etapa pelo Corrigir etapa.",
        dataEntregaReal:
          "A obra já foi entregue: a data não pode ficar vazia. Para mudar isso, volte a etapa pelo Corrigir etapa.",
      },
    });
  });

  it("no futuro → erro", () => {
    const r = validarDatasRealizadas({ dataInicioProducaoReal: "2026-11-18", dataEntregaReal: "" }, "producao", MEDICAO, HOJE);
    expect(r).toEqual({ ok: false, erros: { dataInicioProducaoReal: "A data não pode ser no futuro." } });
  });

  it("hoje é aceito", () => {
    expect(validarDatasRealizadas({ dataInicioProducaoReal: HOJE, dataEntregaReal: "" }, "producao", MEDICAO, HOJE).ok).toBe(true);
  });

  it("data inválida e fora do período", () => {
    expect(validarDatasRealizadas({ dataInicioProducaoReal: "2026-02-30", dataEntregaReal: "" }, "producao", null, HOJE)).toEqual({
      ok: false,
      erros: { dataInicioProducaoReal: "Data inválida." },
    });
    expect(validarDatasRealizadas({ dataInicioProducaoReal: "2019-12-31", dataEntregaReal: "" }, "producao", null, HOJE)).toEqual({
      ok: false,
      erros: { dataInicioProducaoReal: "Use uma data entre 2020 e 2100." },
    });
  });

  it("início realizado antes da medição → erro", () => {
    expect(validarDatasRealizadas({ dataInicioProducaoReal: "2026-11-04", dataEntregaReal: "" }, "producao", MEDICAO, HOJE)).toEqual({
      ok: false,
      erros: { dataInicioProducaoReal: "O início da produção não pode ser antes da medição." },
    });
  });

  it("início realizado no dia da medição é aceito; sem medição não compara", () => {
    expect(validarDatasRealizadas({ dataInicioProducaoReal: MEDICAO, dataEntregaReal: "" }, "producao", MEDICAO, HOJE).ok).toBe(true);
    expect(validarDatasRealizadas({ dataInicioProducaoReal: "2026-11-01", dataEntregaReal: "" }, "producao", null, HOJE).ok).toBe(true);
  });

  it("entrega realizada antes do início realizado → erro na entrega", () => {
    expect(
      validarDatasRealizadas({ dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-09" }, "entrega", MEDICAO, HOJE),
    ).toEqual({ ok: true, dados: { data_inicio_producao_real: "2026-11-10", data_entrega_real: null } });
    expect(
      validarDatasRealizadas({ dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-09" }, "instalacao", MEDICAO, HOJE),
    ).toEqual({ ok: false, erros: { dataEntregaReal: "A entrega não pode ser antes do início da produção." } });
  });
});

describe("compararComPlanejado", () => {
  it("produção antes do planejado → success, plural", () => {
    expect(compararComPlanejado("producao", "2026-11-28", "2026-11-30")).toEqual({
      texto: "Produção começou em 28/11 (2 dias antes do planejado)",
      tom: "success",
    });
  });

  it("produção 1 dia antes → singular", () => {
    expect(compararComPlanejado("producao", "2026-11-29", "2026-11-30").texto).toBe(
      "Produção começou em 29/11 (1 dia antes do planejado)",
    );
  });

  it("produção no dia planejado → success", () => {
    expect(compararComPlanejado("producao", "2026-11-30", "2026-11-30")).toEqual({
      texto: "Produção começou em 30/11 (no dia planejado)",
      tom: "success",
    });
  });

  it("produção depois do planejado → warning", () => {
    expect(compararComPlanejado("producao", "2026-12-03", "2026-11-30")).toEqual({
      texto: "Produção começou em 03/12 (3 dias depois do planejado)",
      tom: "warning",
    });
  });

  it("entrega antes do prazo → success", () => {
    expect(compararComPlanejado("entrega", "2026-12-13", "2026-12-15")).toEqual({
      texto: "Entregue em 13/12 (2 dias antes do prazo)",
      tom: "success",
    });
  });

  it("entrega no prazo → success", () => {
    expect(compararComPlanejado("entrega", "2026-12-15", "2026-12-15")).toEqual({
      texto: "Entregue em 15/12 (no prazo)",
      tom: "success",
    });
  });

  it("entrega depois do prazo → danger, e 1 dia no singular", () => {
    expect(compararComPlanejado("entrega", "2026-12-20", "2026-12-15")).toEqual({
      texto: "Entregue em 20/12 (5 dias depois do prazo)",
      tom: "danger",
    });
    expect(compararComPlanejado("entrega", "2026-12-16", "2026-12-15").texto).toBe("Entregue em 16/12 (1 dia depois do prazo)");
  });

  it("sem planejado → só a data, sem comparação (neutro)", () => {
    expect(compararComPlanejado("producao", "2026-11-28", null)).toEqual({
      texto: "Produção começou em 28/11",
      tom: "neutro",
    });
  });
});

describe("colunasQueMudaram (o que entra no update da etapa)", () => {
  it("só as datas que mudaram, com o nome da coluna", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: null };
    const novas = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-17" };
    expect(colunasQueMudaram(atuais, novas)).toEqual({ data_entrega_real: "2026-11-17" });
  });

  it("limpar também é mudança", () => {
    const atuais = { dataInicioProducaoReal: "2026-11-10", dataEntregaReal: "2026-11-14" };
    expect(colunasQueMudaram(atuais, { dataInicioProducaoReal: null, dataEntregaReal: null })).toEqual({
      data_inicio_producao_real: null,
      data_entrega_real: null,
    });
  });

  it("nada mudou → objeto vazio", () => {
    expect(colunasQueMudaram(VAZIAS, VAZIAS)).toEqual({});
  });
});
