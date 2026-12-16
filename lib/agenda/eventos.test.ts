import { describe, expect, it } from "vitest";
import { diasDaSemana } from "./semana";
import {
  eventosDaAgenda,
  totalDeEventos,
  type CompraParaAgenda,
  type DiaDaAgenda,
  type ObraParaAgenda,
  type ParcelaParaAgenda,
} from "./eventos";

// Semana de 14 a 20/12/2026; "hoje" é quarta, 16/12.
const SEMANA = diasDaSemana("2026-12-14");
const HOJE = "2026-12-16";

function obra(extra: Partial<ObraParaAgenda> = {}): ObraParaAgenda {
  return {
    id: "o1",
    nomeCliente: "Ana",
    endereco: "Rua A, 1",
    etapa: "contramarco",
    dataContramarco: null,
    dataMedicao: null,
    dataInicioProducao: null,
    dataEntrega: "2027-03-01",
    dataInicioProducaoReal: null,
    dataEntregaReal: null,
    ...extra,
  };
}

function compra(extra: Partial<CompraParaAgenda> = {}): CompraParaAgenda {
  return { compraId: "c1", obraId: "o1", nomeMaterial: "Vidro", prazoDias: 10, pedido: null, chegada: null, ...extra };
}

function parcela(extra: Partial<ParcelaParaAgenda> = {}): ParcelaParaAgenda {
  return { parcelaId: "p1", obraId: "o1", valor: "1500.00", vencimento: "2026-12-15", recebidaEm: null, ...extra };
}

type Dados = { obras?: ObraParaAgenda[]; compras?: CompraParaAgenda[]; parcelas?: ParcelaParaAgenda[] };

function montar(dados: Dados, opcoes = { parcelas: false }, hoje = HOJE, dias = SEMANA): DiaDaAgenda[] {
  return eventosDaAgenda(
    { obras: dados.obras ?? [], compras: dados.compras ?? [], parcelas: dados.parcelas ?? [] },
    dias,
    hoje,
    opcoes,
  );
}

const todos = (dias: DiaDaAgenda[]) => dias.flatMap((d) => d.eventos.map((e) => ({ ...e, dia: d.data })));

describe("estrutura", () => {
  it("devolve sempre os 7 dias, mesmo sem nenhum evento (estado vazio por dia e por semana)", () => {
    const dias = montar({});
    expect(dias.map((d) => d.data)).toEqual(SEMANA);
    expect(dias.every((d) => d.eventos.length === 0)).toBe(true);
    expect(totalDeEventos(dias)).toBe(0);
  });
  it("datas fora da semana não entram", () => {
    const dias = montar({ obras: [obra({ dataContramarco: "2026-12-21", dataEntrega: "2026-12-13" })] });
    expect(totalDeEventos(dias)).toBe(0);
  });
  it("datas ausentes não viram evento (nada é inventado)", () => {
    const dias = montar({ obras: [obra({ dataEntrega: null })], compras: [compra()] });
    expect(totalDeEventos(dias)).toBe(0);
  });
});

describe("contramarco e medição: estado pela etapa, não só pela data", () => {
  it("contramarco no futuro e não feito: previsto", () => {
    const [e] = todos(montar({ obras: [obra({ dataContramarco: "2026-12-18" })] }));
    expect(e).toMatchObject({ tipo: "contramarco", estado: "previsto", dia: "2026-12-18" });
  });
  it("no próprio dia ainda não é atrasado", () => {
    const [e] = todos(montar({ obras: [obra({ dataContramarco: HOJE })] }));
    expect(e.estado).toBe("previsto");
  });
  it("passou e a obra continua em Contramarco: atrasado", () => {
    const [e] = todos(montar({ obras: [obra({ dataContramarco: "2026-12-15" })] }));
    expect(e.estado).toBe("atrasado");
  });
  it("passou, mas a obra já está em Medição: concluído", () => {
    const [e] = todos(montar({ obras: [obra({ etapa: "medicao", dataContramarco: "2026-12-15" })] }));
    expect(e.estado).toBe("concluido");
  });
  it("medição: concluída a partir de Planejamento e compras; atrasada antes disso", () => {
    const feita = todos(montar({ obras: [obra({ etapa: "planejamento_compras", dataMedicao: "2026-12-14" })] }));
    expect(feita[0]).toMatchObject({ tipo: "medicao", estado: "concluido" });
    const atrasada = todos(montar({ obras: [obra({ etapa: "medicao", dataMedicao: "2026-12-14" })] }));
    expect(atrasada[0]).toMatchObject({ tipo: "medicao", estado: "atrasado" });
  });
});

describe("início da produção e entrega: um evento só, na data real quando existe", () => {
  it("produção sem início real: na data planejada, previsto ou atrasado", () => {
    expect(todos(montar({ obras: [obra({ dataInicioProducao: "2026-12-17" })] }))[0]).toMatchObject({
      tipo: "producao",
      estado: "previsto",
      dia: "2026-12-17",
      detalhe: null,
    });
    expect(todos(montar({ obras: [obra({ dataInicioProducao: "2026-12-15" })] }))[0].estado).toBe("atrasado");
  });
  it("produção com início real: só na data real, concluída, com o planejado no detalhe", () => {
    const eventos = todos(
      montar({
        obras: [obra({ etapa: "producao", dataInicioProducao: "2026-12-18", dataInicioProducaoReal: "2026-12-15" })],
      }),
    );
    expect(eventos).toHaveLength(1);
    expect(eventos[0]).toMatchObject({ estado: "concluido", dia: "2026-12-15", detalhe: "Planejado: 18/12" });
  });
  it("produção real noutra semana: o planejado desta semana não aparece", () => {
    const eventos = todos(
      montar({
        obras: [obra({ etapa: "producao", dataInicioProducao: "2026-12-16", dataInicioProducaoReal: "2026-12-10" })],
      }),
    );
    expect(eventos).toHaveLength(0);
  });
  it("entrega sem entrega real: na data do contrato; atrasada se passou", () => {
    expect(todos(montar({ obras: [obra({ dataEntrega: "2026-12-19" })] }))[0]).toMatchObject({
      tipo: "entrega",
      estado: "previsto",
    });
    expect(todos(montar({ obras: [obra({ dataEntrega: "2026-12-14" })] }))[0].estado).toBe("atrasado");
  });
  it("entrega real: só na data real, concluída, com 'Contrato: dd/mm' no detalhe", () => {
    const eventos = todos(
      montar({ obras: [obra({ etapa: "instalacao", dataEntrega: "2026-12-20", dataEntregaReal: "2026-12-16" })] }),
    );
    expect(eventos).toHaveLength(1);
    expect(eventos[0]).toMatchObject({ tipo: "entrega", estado: "concluido", dia: "2026-12-16", detalhe: "Contrato: 20/12" });
  });
});

describe("chegada de material", () => {
  const emPlanejamento = obra({ etapa: "planejamento_compras" });
  it("sem pedido: não há chegada prevista, então não há evento", () => {
    expect(totalDeEventos(montar({ obras: [emPlanejamento], compras: [compra()] }))).toBe(0);
  });
  it("com pedido: na chegada prevista (pedido + prazo); prevista ou atrasada", () => {
    const prevista = todos(montar({ obras: [emPlanejamento], compras: [compra({ pedido: "2026-12-08" })] }));
    expect(prevista[0]).toMatchObject({ tipo: "chegada", estado: "previsto", dia: "2026-12-18", detalhe: "Vidro" });
    const atrasada = todos(montar({ obras: [emPlanejamento], compras: [compra({ pedido: "2026-12-04" })] }));
    expect(atrasada[0]).toMatchObject({ estado: "atrasado", dia: "2026-12-14" });
  });
  it("chegou: só na data real, concluída, mesmo que a prevista caia nesta semana", () => {
    const eventos = todos(
      montar({ obras: [emPlanejamento], compras: [compra({ pedido: "2026-12-08", chegada: "2026-12-11" })] }),
    );
    expect(eventos).toHaveLength(0);
    const nestaSemana = todos(
      montar({ obras: [emPlanejamento], compras: [compra({ pedido: "2026-12-01", chegada: "2026-12-15" })] }),
    );
    expect(nestaSemana).toHaveLength(1);
    expect(nestaSemana[0]).toMatchObject({ estado: "concluido", dia: "2026-12-15" });
  });
  it("compra de obra que não está na lista é ignorada", () => {
    expect(totalDeEventos(montar({ obras: [], compras: [compra({ pedido: "2026-12-08" })] }))).toBe(0);
  });
});

describe("parcelas (filtro opcional)", () => {
  const dados = {
    obras: [obra()],
    parcelas: [
      parcela({ parcelaId: "p1", vencimento: "2026-12-15" }),
      parcela({ parcelaId: "p2", vencimento: "2026-12-16" }),
      parcela({ parcelaId: "p3", vencimento: "2026-12-01", recebidaEm: "2026-12-17" }),
    ],
  };
  it("desligado: nenhuma parcela", () => {
    expect(totalDeEventos(montar(dados))).toBe(0);
  });
  it("ligado: vencida = atrasado; vence hoje = previsto; recebida = concluído na data do recebimento", () => {
    const eventos = todos(montar(dados, { parcelas: true }));
    expect(eventos.map((e) => [e.dia, e.estado, e.detalhe])).toEqual([
      ["2026-12-15", "atrasado", "R$ 1.500,00"],
      ["2026-12-16", "previsto", "R$ 1.500,00"],
      ["2026-12-17", "concluido", "R$ 1.500,00"],
    ]);
  });
});

describe("ordem, links e chaves", () => {
  it("no mesmo dia: pela ordem dos tipos e depois pelo cliente", () => {
    const dia = "2026-12-17";
    const eventos = todos(
      montar(
        {
          obras: [
            obra({ id: "b", nomeCliente: "Bruno", dataEntrega: dia, etapa: "planejamento_compras" }),
            obra({ id: "a", nomeCliente: "Álvaro", dataEntrega: dia, dataContramarco: dia }),
          ],
          compras: [compra({ obraId: "b", pedido: "2026-12-07" })],
          parcelas: [parcela({ obraId: "a", vencimento: dia })],
        },
        { parcelas: true },
      ),
    );
    expect(eventos.map((e) => `${e.tipo}:${e.cliente}`)).toEqual([
      "contramarco:Álvaro",
      "entrega:Álvaro",
      "entrega:Bruno",
      "chegada:Bruno",
      "parcela:Álvaro",
    ]);
  });
  it("cada tipo abre a aba certa da ficha", () => {
    const dia = "2026-12-17";
    const eventos = todos(
      montar(
        {
          obras: [obra({ etapa: "planejamento_compras", dataEntrega: dia })],
          compras: [compra({ pedido: "2026-12-07" })],
          parcelas: [parcela({ vencimento: dia })],
        },
        { parcelas: true },
      ),
    );
    expect(Object.fromEntries(eventos.map((e) => [e.tipo, e.href]))).toEqual({
      entrega: "/obras/o1",
      chegada: "/obras/o1?aba=compras",
      parcela: "/obras/o1?aba=financeiro",
    });
  });
  it("as chaves são únicas (duas compras e duas parcelas da mesma obra no mesmo dia)", () => {
    const eventos = todos(
      montar(
        {
          obras: [obra({ etapa: "planejamento_compras" })],
          compras: [
            compra({ compraId: "c1", nomeMaterial: "Vidro", pedido: "2026-12-07" }),
            compra({ compraId: "c2", nomeMaterial: "Alumínio", prazoDias: 7, pedido: "2026-12-10" }),
          ],
          parcelas: [parcela({ parcelaId: "p1", vencimento: "2026-12-17" }), parcela({ parcelaId: "p2", vencimento: "2026-12-17" })],
        },
        { parcelas: true },
      ),
    );
    expect(eventos).toHaveLength(4);
    expect(new Set(eventos.map((e) => e.chave)).size).toBe(4);
  });
});
