import { describe, expect, it } from "vitest";
import {
  etapaAconteceu,
  faltaCadastrarCompras,
  situacaoDaObra,
  textoDaSituacao,
  type CompraParaSituacao,
  type ObraParaSituacao,
} from "./situacao";

const HOJE = "2026-11-18";

// Obra em Contramarco, com todas as datas planejadas no futuro: no prazo.
const base: ObraParaSituacao = {
  etapa: "contramarco",
  dataContramarco: "2026-11-20",
  dataMedicao: "2026-11-25",
  dataInicioProducao: "2026-12-01",
  dataEntrega: "2026-12-12",
  dataInicioProducaoReal: null,
  dataEntregaReal: null,
};

const vidro = (extra: Partial<CompraParaSituacao> = {}): CompraParaSituacao => ({
  nomeMaterial: "Vidro",
  prazoDias: 10,
  dataIniciar: "2026-11-21",
  pedido: null,
  chegada: null,
  ...extra,
});

describe("situacaoDaObra: no prazo", () => {
  it("tudo no futuro → no prazo, com os dias para a entrega", () => {
    expect(situacaoDaObra(base, [], HOJE)).toEqual({
      tipo: "no_prazo",
      motivos: [],
      diasParaEntrega: 24,
      diasDeAtraso: null,
    });
  });

  it("sem datas planejadas (além da entrega) → no prazo", () => {
    const obra = { ...base, dataContramarco: null, dataMedicao: null, dataInicioProducao: null };
    expect(situacaoDaObra(obra, [], HOJE).tipo).toBe("no_prazo");
  });

  it("entrega hoje ainda é no prazo (0 dias)", () => {
    const obra = { ...base, etapa: "entrega" as const, dataInicioProducaoReal: "2026-11-10", dataEntrega: HOJE };
    const obraOrdenada = { ...obra, dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", dataInicioProducao: "2026-11-10" };
    expect(situacaoDaObra(obraOrdenada, [vidro({ pedido: "2026-11-01", chegada: "2026-11-08" })], HOJE)).toMatchObject({
      tipo: "no_prazo",
      diasParaEntrega: 0,
    });
  });
});

describe("situacaoDaObra: 'a etapa aconteceu' (atrasos de etapa)", () => {
  it("contramarco planejado = hoje → não atrasada", () => {
    expect(situacaoDaObra({ ...base, dataContramarco: HOJE }, [], HOJE).tipo).toBe("no_prazo");
  });

  it("contramarco ontem, obra ainda em Contramarco → atrasada", () => {
    expect(situacaoDaObra({ ...base, dataContramarco: "2026-11-17" }, [], HOJE)).toMatchObject({
      tipo: "atrasada",
      motivos: ["Contramarco atrasado (previsto 17/11)"],
    });
  });

  it("contramarco ontem, mas a obra já está em Medição → o contramarco aconteceu", () => {
    const obra = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-17" };
    expect(situacaoDaObra(obra, [], HOJE).tipo).toBe("no_prazo");
  });

  it("medição planejada = hoje → não atrasada", () => {
    const obra = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-10", dataMedicao: HOJE };
    expect(situacaoDaObra(obra, [], HOJE).tipo).toBe("no_prazo");
  });

  it("medição ontem, obra em Medição → atrasada", () => {
    const obra = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-10", dataMedicao: "2026-11-17" };
    expect(situacaoDaObra(obra, [], HOJE).motivos).toEqual(["Medição atrasada (prevista 17/11)"]);
  });

  it("medição ontem, obra já em Planejamento → a medição aconteceu", () => {
    const obra = {
      ...base,
      etapa: "planejamento_compras" as const,
      dataContramarco: "2026-11-10",
      dataMedicao: "2026-11-17",
    };
    expect(situacaoDaObra(obra, [vidro()], HOJE).tipo).toBe("no_prazo");
  });

  it("início da produção planejado = hoje, sem início realizado → não atrasada", () => {
    const obra = {
      ...base,
      etapa: "planejamento_compras" as const,
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: HOJE,
    };
    expect(situacaoDaObra(obra, [vidro({ dataIniciar: "2026-11-25" })], HOJE).tipo).toBe("no_prazo");
  });

  it("início da produção ontem, sem início realizado → atrasada", () => {
    const obra = {
      ...base,
      etapa: "planejamento_compras" as const,
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-17",
    };
    expect(situacaoDaObra(obra, [vidro({ dataIniciar: "2026-11-25" })], HOJE).motivos).toEqual([
      "Produção atrasada (prevista 17/11)",
    ]);
  });

  it("início da produção ontem, COM início realizado → a produção aconteceu", () => {
    const obra = {
      ...base,
      etapa: "producao" as const,
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-17",
      dataInicioProducaoReal: "2026-11-17",
    };
    expect(situacaoDaObra(obra, [vidro({ pedido: "2026-11-01", chegada: "2026-11-10" })], HOJE).tipo).toBe("no_prazo");
  });

  it("entrega do contrato ontem, sem entrega realizada → atrasada", () => {
    const obra = {
      ...base,
      etapa: "entrega" as const,
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataEntrega: "2026-11-17",
      dataInicioProducaoReal: "2026-11-10",
    };
    expect(situacaoDaObra(obra, [vidro({ pedido: "2026-11-01", chegada: "2026-11-08" })], HOJE)).toEqual({
      tipo: "atrasada",
      motivos: ["Entrega vencida há 1 dia"],
      diasParaEntrega: -1,
      diasDeAtraso: null,
    });
  });
});

describe("situacaoDaObra: entregue (não avalia atraso nem risco)", () => {
  const entregue = {
    ...base,
    etapa: "instalacao" as const,
    dataContramarco: "2026-11-01",
    dataMedicao: "2026-11-05",
    dataInicioProducao: "2026-11-10",
    dataEntrega: "2026-11-16",
    dataInicioProducaoReal: "2026-11-10",
  };

  it("Instalação com entrega no prazo → entregue_no_prazo", () => {
    expect(situacaoDaObra({ ...entregue, dataEntregaReal: "2026-11-14" }, [], HOJE)).toEqual({
      tipo: "entregue_no_prazo",
      motivos: ["Entregue em 14/11 (2 dias antes do prazo)"],
      diasParaEntrega: null,
      diasDeAtraso: null,
    });
  });

  it("Instalação entregue depois do contrato → entregue_com_atraso, com os dias", () => {
    expect(situacaoDaObra({ ...entregue, dataEntregaReal: "2026-11-17" }, [], HOJE)).toEqual({
      tipo: "entregue_com_atraso",
      motivos: ["Entregue em 17/11 (1 dia depois do prazo)"],
      diasParaEntrega: null,
      diasDeAtraso: 1,
    });
  });

  it("Concluída também: compras esquecidas não contam depois de entregue", () => {
    const obra = { ...entregue, etapa: "concluida" as const, dataEntregaReal: "2026-11-16" };
    expect(situacaoDaObra(obra, [vidro({ dataIniciar: "2026-11-01" })], HOJE).tipo).toBe("entregue_no_prazo");
  });
});

describe("situacaoDaObra: em risco", () => {
  const planejamento = {
    ...base,
    etapa: "planejamento_compras" as const,
    dataContramarco: "2026-11-01",
    dataMedicao: "2026-11-05",
  };

  it("Planejamento sem nenhuma compra → em risco", () => {
    expect(situacaoDaObra(planejamento, [], HOJE)).toMatchObject({
      tipo: "em_risco",
      motivos: ["Nenhuma compra cadastrada"],
    });
  });

  it("antes do Planejamento, sem compras, não é risco", () => {
    // Medição ainda no futuro (25/11), para não cair em "Medição atrasada".
    const obra = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-01" };
    expect(situacaoDaObra(obra, [], HOJE).tipo).toBe("no_prazo");
  });

  it("pedido esquecido → em risco, com a data que era", () => {
    expect(situacaoDaObra(planejamento, [vidro({ dataIniciar: "2026-11-15" })], HOJE)).toMatchObject({
      tipo: "em_risco",
      motivos: ["Pedido de Vidro esquecido (era 15/11)"],
    });
  });

  it("chegada atrasada → em risco, com a chegada prevista (virada de mês)", () => {
    const compra = vidro({ dataIniciar: "2026-10-25", pedido: "2026-10-30" }); // + 10 = 09/11
    expect(situacaoDaObra(planejamento, [compra], HOJE).motivos).toEqual(["Chegada de Vidro atrasada (prevista 09/11)"]);
  });

  it("várias causas: chegada atrasada antes de pedido esquecido; mais antiga primeiro", () => {
    const compras = [
      vidro({ nomeMaterial: "Acessórios", dataIniciar: "2026-11-16" }),
      vidro({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-12" }),
      vidro({ nomeMaterial: "PVC", dataIniciar: "2026-11-01", pedido: "2026-11-02", prazoDias: 5 }),
    ];
    expect(situacaoDaObra(planejamento, compras, HOJE).motivos).toEqual([
      "Chegada de PVC atrasada (prevista 07/11)",
      "Pedido de Alumínio esquecido (era 12/11)",
      "Pedido de Acessórios esquecido (era 16/11)",
    ]);
  });
});

describe("situacaoDaObra: prioridade e ordem dos motivos", () => {
  it("atrasada vence em risco, e os riscos vêm depois dos atrasos", () => {
    const obra = {
      ...base,
      etapa: "medicao" as const,
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-10",
      dataInicioProducao: "2026-11-12",
      dataEntrega: "2026-11-15",
    };
    // Pedido feito (antes da regra da 6b) e chegada prevista em 12/11: continua
    // contando como risco mesmo com a obra em Medição.
    const compras = [vidro({ dataIniciar: "2026-11-02", pedido: "2026-11-02" })];
    expect(situacaoDaObra(obra, compras, HOJE)).toEqual({
      tipo: "atrasada",
      motivos: [
        "Entrega vencida há 3 dias",
        "Produção atrasada (prevista 12/11)",
        "Medição atrasada (prevista 10/11)",
        "Chegada de Vidro atrasada (prevista 12/11)",
      ],
      diasParaEntrega: -3,
      diasDeAtraso: null,
    });
  });
});

describe("textoDaSituacao (selo + linha de baixo)", () => {
  it("no prazo: plural, singular e hoje", () => {
    const s = { tipo: "no_prazo" as const, motivos: [], diasDeAtraso: null };
    expect(textoDaSituacao({ ...s, diasParaEntrega: 12 })).toEqual({
      rotulo: "No prazo",
      detalhe: "Faltam 12 dias para a entrega",
      tom: "success",
      entregaVencida: false,
    });
    expect(textoDaSituacao({ ...s, diasParaEntrega: 1 }).detalhe).toBe("Falta 1 dia para a entrega");
    expect(textoDaSituacao({ ...s, diasParaEntrega: 0 }).detalhe).toBe("Entrega hoje");
  });

  it("em risco e atrasada: o primeiro motivo embaixo", () => {
    expect(
      textoDaSituacao({ tipo: "em_risco", motivos: ["Nenhuma compra cadastrada"], diasParaEntrega: 5, diasDeAtraso: null }),
    ).toEqual({ rotulo: "Em risco", detalhe: "Nenhuma compra cadastrada", tom: "warning", entregaVencida: false });
    expect(
      textoDaSituacao({ tipo: "atrasada", motivos: ["Medição atrasada (prevista 10/11)", "x"], diasParaEntrega: 5, diasDeAtraso: null }),
    ).toEqual({ rotulo: "Atrasada", detalhe: "Medição atrasada (prevista 10/11)", tom: "danger", entregaVencida: false });
  });

  it("entregue: no prazo em success; com atraso em danger, com singular/plural", () => {
    expect(
      textoDaSituacao({ tipo: "entregue_no_prazo", motivos: ["Entregue em 14/11 (no prazo)"], diasParaEntrega: null, diasDeAtraso: null }),
    ).toEqual({ rotulo: "Entregue no prazo", detalhe: "Entregue em 14/11 (no prazo)", tom: "success", entregaVencida: false });
    expect(
      textoDaSituacao({ tipo: "entregue_com_atraso", motivos: ["m"], diasParaEntrega: null, diasDeAtraso: 1 }).rotulo,
    ).toBe("Entregue com atraso (1 dia)");
    expect(
      textoDaSituacao({ tipo: "entregue_com_atraso", motivos: ["m"], diasParaEntrega: null, diasDeAtraso: 3 }),
    ).toEqual({ rotulo: "Entregue com atraso (3 dias)", detalhe: "m", tom: "danger", entregaVencida: false });
  });
});

describe("etapaAconteceu (usada pela situação e pelo painel)", () => {
  const obra = { etapa: "contramarco" as const, dataInicioProducaoReal: null, dataEntregaReal: null };

  it("contramarco: aconteceu a partir de Medição", () => {
    expect(etapaAconteceu(obra, "contramarco")).toBe(false);
    expect(etapaAconteceu({ ...obra, etapa: "medicao" }, "contramarco")).toBe(true);
  });

  it("medição: aconteceu a partir de Planejamento e compras", () => {
    expect(etapaAconteceu({ ...obra, etapa: "medicao" }, "medicao")).toBe(false);
    expect(etapaAconteceu({ ...obra, etapa: "planejamento_compras" }, "medicao")).toBe(true);
  });

  it("produção: aconteceu quando existe o início realizado", () => {
    expect(etapaAconteceu({ ...obra, etapa: "planejamento_compras" }, "producao")).toBe(false);
    expect(etapaAconteceu({ ...obra, etapa: "producao", dataInicioProducaoReal: "2026-11-10" }, "producao")).toBe(true);
  });

  it("entrega: aconteceu quando existe a entrega realizada", () => {
    expect(etapaAconteceu({ ...obra, etapa: "entrega", dataInicioProducaoReal: "2026-11-10" }, "entrega")).toBe(false);
    expect(etapaAconteceu({ ...obra, etapa: "instalacao", dataEntregaReal: "2026-11-15" }, "entrega")).toBe(true);
  });
});

describe("faltaCadastrarCompras (o \"Nenhuma compra cadastrada\" da 5a)", () => {
  it("Planejamento ou depois, sem compras → falta", () => {
    expect(faltaCadastrarCompras("planejamento_compras", [])).toBe(true);
    expect(faltaCadastrarCompras("producao", [])).toBe(true);
  });

  it("antes do Planejamento, ou com compras → não falta", () => {
    expect(faltaCadastrarCompras("medicao", [])).toBe(false);
    expect(faltaCadastrarCompras("planejamento_compras", [vidro()])).toBe(false);
  });
});

// Tarefa 6b: antes de Planejamento e compras, compra sem pedido fica
// "aguardando medição" e não deixa a obra em risco.
describe("situacaoDaObra: compra aguardando medição", () => {
  const ONTEM = "2026-11-17";

  it("obra em Medição com a data de iniciar ontem e sem pedido → no prazo (sem \"Pedido esquecido\")", () => {
    const obra = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-10" };
    const situacao = situacaoDaObra(obra, [vidro({ dataIniciar: ONTEM })], HOJE);
    expect(situacao.tipo).toBe("no_prazo");
    expect(situacao.motivos).toEqual([]);
  });

  it("a mesma obra em Planejamento → em risco, com o pedido esquecido", () => {
    const obra = { ...base, etapa: "planejamento_compras" as const, dataContramarco: "2026-11-10", dataMedicao: "2026-11-12" };
    const situacao = situacaoDaObra(obra, [vidro({ dataIniciar: ONTEM })], HOJE);
    expect(situacao.tipo).toBe("em_risco");
    expect(situacao.motivos).toEqual(["Pedido de Vidro esquecido (era 17/11)"]);
  });
});

describe("entrega vencida (sem estado novo: continua Atrasada)", () => {
  const vencida = (dataEntrega: string) => ({
    ...base,
    etapa: "entrega" as const,
    dataContramarco: "2026-11-01",
    dataMedicao: "2026-11-05",
    dataInicioProducao: "2026-11-10",
    dataEntrega,
    dataInicioProducaoReal: "2026-11-10",
  });
  const chegou = [vidro({ pedido: "2026-11-01", chegada: "2026-11-08" })];

  it("o motivo diz há quantos dias a entrega do contrato venceu (singular e plural)", () => {
    expect(situacaoDaObra(vencida("2026-11-17"), chegou, HOJE).motivos[0]).toBe("Entrega vencida há 1 dia");
    expect(situacaoDaObra(vencida("2026-11-08"), chegou, HOJE).motivos[0]).toBe("Entrega vencida há 10 dias");
  });

  it("no próprio dia da entrega não é vencida", () => {
    const s = situacaoDaObra(vencida("2026-11-18"), chegou, HOJE);
    expect(s.tipo).toBe("no_prazo");
    expect(textoDaSituacao(s).entregaVencida).toBe(false);
  });

  it("textoDaSituacao marca entregaVencida (para o texto em vermelho) só quando a entrega do contrato venceu", () => {
    expect(textoDaSituacao(situacaoDaObra(vencida("2026-11-10"), chegou, HOJE))).toEqual({
      rotulo: "Atrasada",
      detalhe: "Entrega vencida há 8 dias",
      tom: "danger",
      entregaVencida: true,
    });
    // Atrasada por outra etapa, com a entrega ainda no futuro: não.
    const medicao = { ...base, etapa: "medicao" as const, dataContramarco: "2026-11-01", dataMedicao: "2026-11-10" };
    expect(textoDaSituacao(situacaoDaObra(medicao, [], HOJE)).entregaVencida).toBe(false);
  });

  it("obra entregue com atraso não é \"entrega vencida\" (já foi entregue)", () => {
    const entregue = { ...vencida("2026-11-10"), etapa: "instalacao" as const, dataEntregaReal: "2026-11-12" };
    expect(textoDaSituacao(situacaoDaObra(entregue, chegou, HOJE)).entregaVencida).toBe(false);
  });
});
