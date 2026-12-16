import { describe, expect, it } from "vitest";
import {
  abaDoItem,
  montarPainel,
  textoDoItem,
  type CompraParaPainel,
  type ObraParaPainel,
  type Painel,
  type ParcelaParaPainel,
} from "./montar";

const HOJE = "2026-11-18"; // quarta-feira

// Obra em Contramarco com tudo no futuro distante: não aparece em nada.
// Cada teste muda só o que interessa.
let contador = 0;
function obra(extra: Partial<ObraParaPainel> = {}): ObraParaPainel {
  contador += 1;
  return {
    id: `obra-${contador}`,
    nomeCliente: `Cliente ${contador}`,
    endereco: `Rua ${contador}`,
    etapa: "contramarco",
    dataContramarco: "2026-12-20",
    dataMedicao: "2026-12-22",
    dataInicioProducao: "2026-12-28",
    dataEntrega: "2027-01-20",
    dataInicioProducaoReal: null,
    dataEntregaReal: null,
    ...extra,
  };
}

const compra = (extra: Partial<CompraParaPainel> = {}): CompraParaPainel => ({
  nomeMaterial: "Vidro",
  prazoDias: 10,
  dataIniciar: "2026-12-18",
  pedido: null,
  chegada: null,
  ...extra,
});

// Monta o Map do jeito que o listarComprasPorObra devolve.
const porObra = (...pares: [ObraParaPainel, CompraParaPainel[]][]) => new Map(pares.map(([o, c]) => [o.id, c]));

// Atalho: só tipo e obra de cada item, para os testes de ordem ficarem curtos.
// "O que fazer hoje" inteiro, na ordem da tela: "Ficou para trás" e depois "Hoje".
const hojeTodo = (painel: Painel) => [...painel.hoje.ficouParaTras, ...painel.hoje.doDia];

// Painel sem nenhum item (o resumo é testado à parte).
const VAZIO = { hoje: { ficouParaTras: [], doDia: [] }, proximas: [], atrasadas: [] };

const resumo = (itens: { tipo: string; obraId: string; material: string | null }[]) =>
  itens.map((item) => `${item.tipo}:${item.obraId}${item.material ? `:${item.material}` : ""}`);

describe("montarPainel: obra sem nada perto", () => {
  it("tudo vazio", () => {
    const o = obra();
    expect(montarPainel([o], porObra([o, []]), HOJE)).toMatchObject(VAZIO);
  });
});

describe("montarPainel: datas das etapas (o que fazer hoje e próximas)", () => {
  it("contramarco = hoje → em hoje, com cliente e endereço", () => {
    const o = obra({ dataContramarco: HOJE });
    expect(hojeTodo(montarPainel([o], porObra([o, []]), HOJE))).toEqual([
      { tipo: "contramarco", obraId: o.id, cliente: o.nomeCliente, endereco: o.endereco, material: null, data: HOJE },
    ]);
  });

  it("contramarco ontem → NÃO entra em hoje (vai para Obras atrasadas)", () => {
    const o = obra({ dataContramarco: "2026-11-17" });
    const painel = montarPainel([o], porObra([o, []]), HOJE);
    expect(hojeTodo(painel)).toEqual([]);
    expect(painel.atrasadas.map((a) => a.obraId)).toEqual([o.id]);
  });

  it("intervalo fechado: hoje+1 e hoje+7 entram em próximas; hoje+8 não", () => {
    const amanha = obra({ dataContramarco: "2026-11-19" });
    const ultimo = obra({ dataContramarco: "2026-11-25" });
    const fora = obra({ dataContramarco: "2026-11-26" });
    const painel = montarPainel(
      [amanha, ultimo, fora],
      porObra([amanha, []], [ultimo, []], [fora, []]),
      HOJE,
    );
    expect(painel.proximas.map((dia) => dia.data)).toEqual(["2026-11-19", "2026-11-25"]);
    expect(hojeTodo(painel)).toEqual([]);
  });

  it("etapa que já aconteceu não aparece (contramarco hoje, obra já em Medição)", () => {
    const o = obra({ etapa: "medicao", dataContramarco: HOJE, dataMedicao: "2026-11-20" });
    const painel = montarPainel([o], porObra([o, []]), HOJE);
    expect(hojeTodo(painel)).toEqual([]);
    expect(resumo(painel.proximas.flatMap((dia) => dia.itens))).toEqual([`medicao:${o.id}`]);
  });

  it("início da produção hoje com produção já começada (início realizado) não aparece", () => {
    const o = obra({
      etapa: "producao",
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: HOJE,
      dataInicioProducaoReal: "2026-11-16",
    });
    const painel = montarPainel([o], porObra([o, [compra({ pedido: "2026-11-01", chegada: "2026-11-10" })]]), HOJE);
    expect(hojeTodo(painel)).toEqual([]);
  });

  it("entrega do contrato = hoje → \"entrega\" em hoje", () => {
    const o = obra({
      etapa: "entrega",
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataInicioProducaoReal: "2026-11-10",
      dataEntrega: HOJE,
    });
    const painel = montarPainel([o], porObra([o, [compra({ pedido: "2026-11-01", chegada: "2026-11-08" })]]), HOJE);
    expect(resumo(hojeTodo(painel))).toEqual([`entrega:${o.id}`]);
  });

  it("virada de mês: hoje 28/11, contramarco 02/12 está em próximas", () => {
    const o = obra({ dataContramarco: "2026-12-02" });
    expect(montarPainel([o], porObra([o, []]), "2026-11-28").proximas.map((dia) => dia.data)).toEqual(["2026-12-02"]);
  });
});

describe("montarPainel: obra entregue não aparece em nada", () => {
  it("Instalação com entrega realizada: nem pedido esquecido, nem datas, nem atrasada", () => {
    const o = obra({
      etapa: "instalacao",
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataEntrega: "2026-11-12",
      dataInicioProducaoReal: "2026-11-10",
      dataEntregaReal: "2026-11-15",
    });
    const compras = [compra({ dataIniciar: "2026-11-01" }), compra({ nomeMaterial: "Alumínio", dataIniciar: HOJE })];
    expect(montarPainel([o], porObra([o, compras]), HOJE)).toMatchObject(VAZIO);
  });
});

describe("montarPainel: compras", () => {
  const planejamento = (extra: Partial<ObraParaPainel> = {}) =>
    obra({ etapa: "planejamento_compras", dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", ...extra });

  it("pedido de hoje: compra sem pedido com a data de iniciar = hoje", () => {
    const o = planejamento();
    expect(hojeTodo(montarPainel([o], porObra([o, [compra({ dataIniciar: HOJE })]]), HOJE))).toEqual([
      { tipo: "pedido", obraId: o.id, cliente: o.nomeCliente, endereco: o.endereco, material: "Vidro", data: HOJE },
    ]);
  });

  it("compra COM pedido e data de iniciar hoje ou amanhã NÃO vira \"Fazer pedido\"", () => {
    const o = planejamento();
    const compras = [
      compra({ dataIniciar: HOJE, pedido: HOJE }),
      compra({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-19", pedido: HOJE }),
    ];
    const painel = montarPainel([o], porObra([o, compras]), HOJE);
    expect(hojeTodo(painel)).toEqual([]);
    expect(painel.proximas).toEqual([]);
  });

  it("compra sem data (sem início da produção e sem ajuste) não aparece", () => {
    const o = planejamento({ dataInicioProducao: null });
    expect(montarPainel([o], porObra([o, [compra({ dataIniciar: null })]]), HOJE)).toMatchObject(VAZIO);
  });

  it("pedido esquecido e chegada atrasada: no topo, mais antigo primeiro; empate: chegada antes", () => {
    const o = planejamento();
    const compras = [
      compra({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-15" }), // esquecido, era 15/11
      compra({ nomeMaterial: "Vidro", dataIniciar: "2026-11-01", pedido: "2026-11-02", prazoDias: 8 }), // chegada prevista 10/11
      compra({ nomeMaterial: "PVC", dataIniciar: "2026-11-10" }), // esquecido, era 10/11 (empata com a chegada)
      compra({ nomeMaterial: "Acessórios", dataIniciar: HOJE }), // pedido de hoje
    ];
    const painel = montarPainel([o], porObra([o, compras]), HOJE);
    expect(resumo(hojeTodo(painel))).toEqual([
      `chegada_atrasada:${o.id}:Vidro`,
      `pedido_esquecido:${o.id}:PVC`,
      `pedido_esquecido:${o.id}:Alumínio`,
      `pedido:${o.id}:Acessórios`,
    ]);
    expect(hojeTodo(painel)[0].data).toBe("2026-11-10");
  });

  it("Planejamento sem nenhuma compra → \"cadastrar compras\" depois dos atrasados e antes do dia", () => {
    const semCompras = planejamento();
    const comEsquecido = planejamento();
    const doDia = obra({ dataContramarco: HOJE });
    const painel = montarPainel(
      [doDia, semCompras, comEsquecido],
      porObra([doDia, []], [semCompras, []], [comEsquecido, [compra({ dataIniciar: "2026-11-16" })]]),
      HOJE,
    );
    expect(resumo(hojeTodo(painel))).toEqual([
      `pedido_esquecido:${comEsquecido.id}:Vidro`,
      `cadastrar_compras:${semCompras.id}`,
      `contramarco:${doDia.id}`,
    ]);
  });

  it("antes do Planejamento, sem compras, não pede para cadastrar", () => {
    const o = obra({ etapa: "medicao", dataContramarco: "2026-11-01" });
    expect(hojeTodo(montarPainel([o], porObra([o, []]), HOJE))).toEqual([]);
  });

  it("duas obras no mesmo dia: pedidos juntos, por material e depois por cliente; etapas antes", () => {
    const a = planejamento({ nomeCliente: "Beatriz" });
    const b = planejamento({ nomeCliente: "Ana" });
    const c = obra({ dataContramarco: "2026-11-20" });
    const painel = montarPainel(
      [a, b, c],
      porObra(
        [a, [compra({ dataIniciar: "2026-11-20" }), compra({ nomeMaterial: "Alumínio", dataIniciar: "2026-11-20" })]],
        [b, [compra({ dataIniciar: "2026-11-20" })]],
        [c, []],
      ),
      HOJE,
    );
    expect(painel.proximas.map((dia) => dia.data)).toEqual(["2026-11-20"]);
    expect(resumo(painel.proximas[0].itens)).toEqual([
      `contramarco:${c.id}`,
      `pedido:${a.id}:Alumínio`,
      `pedido:${b.id}:Vidro`,
      `pedido:${a.id}:Vidro`,
    ]);
  });

  it("próximas agrupadas por dia, em ordem de data", () => {
    const o = planejamento({ dataInicioProducao: "2026-11-24" });
    const compras = [compra({ nomeMaterial: "Vidro", dataIniciar: "2026-11-22" }), compra({ nomeMaterial: "PVC", dataIniciar: "2026-11-19" })];
    const painel = montarPainel([o], porObra([o, compras]), HOJE);
    expect(painel.proximas.map((dia) => [dia.data, resumo(dia.itens)])).toEqual([
      ["2026-11-19", [`pedido:${o.id}:PVC`]],
      ["2026-11-22", [`pedido:${o.id}:Vidro`]],
      ["2026-11-24", [`producao:${o.id}`]],
    ]);
  });
});

describe("montarPainel: obras atrasadas", () => {
  it("com o primeiro motivo; entrega atrasada primeiro (contrato mais antigo), depois as outras (contrato mais próximo)", () => {
    const medicaoLonge = obra({ etapa: "medicao", dataContramarco: "2026-11-01", dataMedicao: "2026-11-10", dataEntrega: "2027-02-01" });
    const medicaoPerto = obra({ etapa: "medicao", dataContramarco: "2026-11-01", dataMedicao: "2026-11-12", dataEntrega: "2026-12-30" });
    const entregaRecente = obra({ dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", dataInicioProducao: "2026-11-10", dataEntrega: "2026-11-16" });
    const entregaAntiga = obra({ dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", dataInicioProducao: "2026-11-10", dataEntrega: "2026-11-12" });
    const noPrazo = obra();
    const obras = [medicaoLonge, medicaoPerto, entregaRecente, entregaAntiga, noPrazo];
    const painel = montarPainel(obras, porObra(...obras.map((o): [ObraParaPainel, CompraParaPainel[]] => [o, []])), HOJE);
    expect(painel.atrasadas.map((a) => [a.obraId, a.motivo])).toEqual([
      [entregaAntiga.id, "Entrega vencida há 6 dias"],
      [entregaRecente.id, "Entrega vencida há 2 dias"],
      [medicaoPerto.id, "Medição atrasada (prevista 12/11)"],
      [medicaoLonge.id, "Medição atrasada (prevista 10/11)"],
    ]);
    expect(painel.atrasadas[0]).toMatchObject({ cliente: entregaAntiga.nomeCliente, endereco: entregaAntiga.endereco });
  });

  it("obra em risco (pedido esquecido) não está em atrasadas, mas o pedido aparece em hoje", () => {
    const o = obra({ etapa: "planejamento_compras", dataContramarco: "2026-11-01", dataMedicao: "2026-11-05" });
    const painel = montarPainel([o], porObra([o, [compra({ dataIniciar: "2026-11-15" })]]), HOJE);
    expect(painel.atrasadas).toEqual([]);
    expect(resumo(hojeTodo(painel))).toEqual([`pedido_esquecido:${o.id}:Vidro`]);
  });
});

describe("montarPainel: \"Ficou para trás\" e \"Hoje\"", () => {
  it("chegada atrasada, pedido esquecido e \"Cadastrar compras\" ficam para trás; etapas e pedidos do dia em Hoje", () => {
    const planejamento = (extra: Partial<ObraParaPainel> = {}) =>
      obra({ etapa: "planejamento_compras", dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", ...extra });
    const comCompras = planejamento();
    const semCompras = planejamento();
    const doDia = obra({ dataContramarco: HOJE });
    const compras = [
      compra({ nomeMaterial: "Vidro", dataIniciar: "2026-11-01", pedido: "2026-11-02", prazoDias: 8 }), // chegada atrasada
      compra({ nomeMaterial: "PVC", dataIniciar: "2026-11-15" }), // pedido esquecido
      compra({ nomeMaterial: "Acessórios", dataIniciar: HOJE }), // pedido de hoje
    ];
    const painel = montarPainel(
      [doDia, comCompras, semCompras],
      porObra([doDia, []], [comCompras, compras], [semCompras, []]),
      HOJE,
    );
    expect(resumo(painel.hoje.ficouParaTras)).toEqual([
      `chegada_atrasada:${comCompras.id}:Vidro`,
      `pedido_esquecido:${comCompras.id}:PVC`,
      `cadastrar_compras:${semCompras.id}`,
    ]);
    expect(resumo(painel.hoje.doDia)).toEqual([`contramarco:${doDia.id}`, `pedido:${comCompras.id}:Acessórios`]);
  });
});

describe("montarPainel: resumo (cards do Início)", () => {
  const planejamento = (extra: Partial<ObraParaPainel> = {}) =>
    obra({ etapa: "planejamento_compras", dataContramarco: "2026-11-01", dataMedicao: "2026-11-05", ...extra });

  it("sem obras: tudo zero", () => {
    expect(montarPainel([], new Map(), HOJE).resumo).toEqual({
      emAndamento: 0,
      noPrazo: 0,
      atrasadas: 0,
      entregaVencida: 0,
      emRisco: 0,
      pedidosHoje: 0,
      pedidosEsquecidos: 0,
    });
  });

  it("conta as obras pela situação da 5a; a entregue em Instalação conta só em andamento", () => {
    const noPrazo = obra();
    const atrasadaEntrega = obra({
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataEntrega: "2026-11-12",
    });
    const atrasadaMedicao = obra({ etapa: "medicao", dataContramarco: "2026-11-01", dataMedicao: "2026-11-10" });
    const emRisco = planejamento(); // sem compras
    const entregue = obra({
      etapa: "instalacao",
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataEntrega: "2026-11-12",
      dataInicioProducaoReal: "2026-11-10",
      dataEntregaReal: "2026-11-15",
    });
    const obras = [noPrazo, atrasadaEntrega, atrasadaMedicao, emRisco, entregue];
    const painel = montarPainel(obras, porObra(...obras.map((o): [ObraParaPainel, CompraParaPainel[]] => [o, []])), HOJE);
    expect(painel.resumo).toMatchObject({ emAndamento: 5, noPrazo: 1, atrasadas: 2, entregaVencida: 1, emRisco: 1 });
  });

  it("obra concluída (se vier na lista) não conta", () => {
    const concluida = obra({
      etapa: "concluida",
      dataContramarco: "2026-11-01",
      dataMedicao: "2026-11-05",
      dataInicioProducao: "2026-11-10",
      dataEntrega: "2026-11-12",
      dataInicioProducaoReal: "2026-11-10",
      dataEntregaReal: "2026-11-12",
    });
    expect(montarPainel([concluida], porObra([concluida, []]), HOJE).resumo.emAndamento).toBe(0);
  });

  it("pedidos para hoje = \"Fazer pedido\" de hoje + pedidos esquecidos (de todas as obras)", () => {
    const a = planejamento();
    const b = planejamento();
    const painel = montarPainel(
      [a, b],
      porObra(
        [a, [compra({ dataIniciar: HOJE }), compra({ nomeMaterial: "PVC", dataIniciar: "2026-11-15" })]],
        [
          b,
          [
            compra({ nomeMaterial: "Alumínio", dataIniciar: HOJE }),
            compra({ nomeMaterial: "Acessórios", dataIniciar: "2026-11-19" }), // amanhã: não conta
            compra({ nomeMaterial: "Vidro", dataIniciar: "2026-11-01", pedido: "2026-11-02", prazoDias: 8 }), // chegada atrasada: não é pedido
          ],
        ],
      ),
      HOJE,
    );
    expect(painel.resumo).toMatchObject({ pedidosHoje: 3, pedidosEsquecidos: 1 });
  });
});

// Tarefa 6b: compra sem pedido numa obra antes de Planejamento e compras
// fica "aguardando medição": não vira "Fazer pedido" nem "Pedido esquecido".
describe("montarPainel: compra aguardando medição", () => {
  const medicao = (extra: Partial<ObraParaPainel> = {}) =>
    obra({ etapa: "medicao", dataContramarco: "2026-11-01", dataMedicao: "2026-12-10", ...extra });

  it("data de iniciar ontem ou hoje, sem pedido: nada no painel e nada nos cards", () => {
    const o = medicao();
    const compras = [compra({ dataIniciar: "2026-11-17" }), compra({ nomeMaterial: "Alumínio", dataIniciar: HOJE })];
    const painel = montarPainel([o], porObra([o, compras]), HOJE);
    expect(hojeTodo(painel)).toEqual([]);
    expect(painel.proximas).toEqual([]);
    expect(painel.resumo).toMatchObject({ pedidosHoje: 0, pedidosEsquecidos: 0, emRisco: 0, noPrazo: 1 });
  });

  it("data de iniciar amanhã: não entra em Próximas datas", () => {
    const o = medicao();
    const painel = montarPainel([o], porObra([o, [compra({ dataIniciar: "2026-11-19" })]]), HOJE);
    expect(painel.proximas).toEqual([]);
  });

  it("a mesma compra com a obra em Planejamento: volta a ser pedido esquecido", () => {
    const o = medicao({ etapa: "planejamento_compras", dataMedicao: "2026-11-05" });
    const painel = montarPainel([o], porObra([o, [compra({ dataIniciar: "2026-11-17" })]]), HOJE);
    expect(resumo(painel.hoje.ficouParaTras)).toEqual([`pedido_esquecido:${o.id}:Vidro`]);
    expect(painel.resumo).toMatchObject({ pedidosHoje: 1, pedidosEsquecidos: 1, emRisco: 1 });
  });

  it("compra com pedido feito antes da regra continua aparecendo (chegada atrasada)", () => {
    const o = medicao();
    const painel = montarPainel([o], porObra([o, [compra({ dataIniciar: "2026-11-01", pedido: "2026-11-01", prazoDias: 5 })]]), HOJE);
    expect(resumo(painel.hoje.ficouParaTras)).toEqual([`chegada_atrasada:${o.id}:Vidro`]);
  });
});

describe("abaDoItem (o link abre a ficha na aba do item)", () => {
  it("compras na aba Compras, parcelas no Financeiro, etapas em Dados da obra", () => {
    expect(abaDoItem("pedido")).toBe("compras");
    expect(abaDoItem("pedido_esquecido")).toBe("compras");
    expect(abaDoItem("chegada_atrasada")).toBe("compras");
    expect(abaDoItem("cadastrar_compras")).toBe("compras");
    expect(abaDoItem("parcela")).toBe("financeiro");
    expect(abaDoItem("parcela_vencida")).toBe("financeiro");
    expect(abaDoItem("medicao")).toBe("dados");
    expect(abaDoItem("entrega")).toBe("dados");
  });
});

describe("textoDoItem", () => {
  const base = { obraId: "x", cliente: "C", endereco: "E" };

  it("compras", () => {
    expect(textoDoItem({ ...base, tipo: "chegada_atrasada", material: "Vidro", data: "2026-11-10" })).toEqual({
      titulo: "Chegada atrasada: Vidro (prevista 10/11)",
      atrasado: true,
    });
    expect(textoDoItem({ ...base, tipo: "pedido_esquecido", material: "PVC", data: "2026-11-15" })).toEqual({
      titulo: "Pedido esquecido: PVC (era 15/11)",
      atrasado: true,
    });
    expect(textoDoItem({ ...base, tipo: "pedido", material: "Vidro", data: HOJE })).toEqual({
      titulo: "Fazer pedido: Vidro",
      atrasado: false,
    });
    expect(textoDoItem({ ...base, tipo: "cadastrar_compras", material: null, data: null })).toEqual({
      titulo: "Cadastrar compras",
      atrasado: true,
    });
  });

  it("etapas", () => {
    const etapa = (tipo: "contramarco" | "medicao" | "producao" | "entrega") =>
      textoDoItem({ ...base, tipo, material: null, data: HOJE }).titulo;
    expect([etapa("contramarco"), etapa("medicao"), etapa("producao"), etapa("entrega")]).toEqual([
      "Contramarco",
      "Medição técnica",
      "Início da produção",
      "Entrega (contrato)",
    ]);
  });
});

// Etapa 5: parcelas a receber no Início. Vêm numa lista à parte (de TODAS as
// obras, também as entregues e concluídas: o pagamento costuma vir depois).
describe("montarPainel: parcelas", () => {
  const parcela = (extra: Partial<ParcelaParaPainel> = {}): ParcelaParaPainel => ({
    parcelaId: "p1",
    obraId: "obra-x",
    cliente: "Cliente X",
    endereco: "Rua X",
    valor: "1500.00",
    vencimento: HOJE,
    recebidaEm: null,
    ...extra,
  });

  it("vencida (antes de hoje) → \"Ficou para trás\"; vence hoje → \"Hoje\"; amanhã → próximas", () => {
    const painel = montarPainel([], new Map(), HOJE, [
      parcela({ parcelaId: "a", vencimento: "2026-11-10" }),
      parcela({ parcelaId: "b", vencimento: HOJE }),
      parcela({ parcelaId: "c", vencimento: "2026-11-19" }),
    ]);
    expect(painel.hoje.ficouParaTras).toEqual([
      expect.objectContaining({ tipo: "parcela_vencida", parcelaId: "a", data: "2026-11-10", valor: "1500.00" }),
    ]);
    expect(painel.hoje.doDia).toEqual([expect.objectContaining({ tipo: "parcela", parcelaId: "b" })]);
    expect(painel.proximas).toEqual([{ data: "2026-11-19", itens: [expect.objectContaining({ parcelaId: "c" })] }]);
  });

  it("recebida não aparece; depois de hoje + 7 também não", () => {
    const painel = montarPainel([], new Map(), HOJE, [
      parcela({ parcelaId: "a", vencimento: "2026-11-10", recebidaEm: "2026-11-10" }),
      parcela({ parcelaId: "b", vencimento: "2026-11-26" }),
    ]);
    expect(painel).toMatchObject(VAZIO);
  });

  it("parcela de hoje + 7 entra nas próximas (intervalo fechado)", () => {
    const painel = montarPainel([], new Map(), HOJE, [parcela({ vencimento: "2026-11-25" })]);
    expect(painel.proximas.map((dia) => dia.data)).toEqual(["2026-11-25"]);
  });

  it("no \"Ficou para trás\", a mais antiga primeiro; no empate, compras antes da parcela", () => {
    const o = obra({ etapa: "planejamento_compras", dataMedicao: "2026-11-01", dataContramarco: "2026-10-20" });
    const painel = montarPainel([o], porObra([o, [compra({ dataIniciar: "2026-11-10" })]]), HOJE, [
      parcela({ parcelaId: "antiga", vencimento: "2026-11-05" }),
      parcela({ parcelaId: "empate", vencimento: "2026-11-10" }),
    ]);
    expect(painel.hoje.ficouParaTras.map((item) => item.parcelaId ?? item.tipo)).toEqual([
      "antiga",
      "pedido_esquecido",
      "empate",
    ]);
  });

  it("no dia, a parcela vem depois das etapas e dos pedidos", () => {
    const o = obra({ dataContramarco: HOJE });
    const painel = montarPainel([o], porObra([o, []]), HOJE, [parcela()]);
    expect(painel.hoje.doDia.map((item) => item.tipo)).toEqual(["contramarco", "parcela"]);
  });

  it("parcelas não mudam os cards (eles contam obras e pedidos)", () => {
    const painel = montarPainel([], new Map(), HOJE, [parcela({ vencimento: "2026-11-10" })]);
    expect(painel.resumo.pedidosHoje).toBe(0);
    expect(painel.resumo.pedidosEsquecidos).toBe(0);
  });

  it("textoDoItem das parcelas", () => {
    const base = { obraId: "x", cliente: "C", endereco: "E", material: null, valor: "1500.00", parcelaId: "p" };
    expect(textoDoItem({ ...base, tipo: "parcela_vencida", data: "2026-11-10" })).toEqual({
      titulo: "Parcela vencida: R$ 1.500,00 (venceu 10/11)",
      atrasado: true,
    });
    expect(textoDoItem({ ...base, tipo: "parcela", data: HOJE })).toEqual({
      titulo: "Receber parcela: R$ 1.500,00",
      atrasado: false,
    });
  });
});
