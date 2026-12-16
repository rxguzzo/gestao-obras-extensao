import { describe, expect, it } from "vitest";
import {
  agruparPorCliente,
  filtrarObras,
  hrefObras,
  LIMITE_BUSCA,
  lerFiltro,
  lerTextoBusca,
  normalizarBusca,
  ordenarAtrasadasPrimeiro,
  palavrasDaBusca,
  type ObraFiltravel,
} from "./filtro";

let contador = 0;
function obra(extra: Partial<ObraFiltravel> = {}): ObraFiltravel & { id: string } {
  contador += 1;
  return {
    id: `obra-${contador}`,
    clienteId: `cliente-${contador}`,
    nomeCliente: `Cliente ${contador}`,
    endereco: `Rua ${contador}`,
    etapa: "contramarco",
    tipoSituacao: "no_prazo",
    ...extra,
  };
}

const ids = (obras: { id: string }[]) => obras.map((o) => o.id);

describe("lerFiltro", () => {
  it("sem parâmetros: Em andamento e busca vazia", () => {
    expect(lerFiltro({})).toEqual({ q: "", situacao: "em-andamento" });
  });

  it("lê a situação e a busca (sem espaços nas pontas)", () => {
    expect(lerFiltro({ q: "  Ana ", situacao: "atrasadas" })).toEqual({ q: "Ana", situacao: "atrasadas" });
  });

  it.each(["todas", "ATRASADAS", "", "constructor"])("situação desconhecida (%j) volta ao padrão", (situacao) => {
    expect(lerFiltro({ situacao }).situacao).toBe("em-andamento");
  });

  it("parâmetro repetido na URL (?q=a&q=b): usa o primeiro", () => {
    expect(lerFiltro({ q: ["Ana", "Bia"], situacao: ["em-risco", "no-prazo"] })).toEqual({
      q: "Ana",
      situacao: "em-risco",
    });
  });

  it(`busca com mais de ${LIMITE_BUSCA} caracteres: o resto é ignorado`, () => {
    expect(LIMITE_BUSCA).toBe(100);
    const longa = "a".repeat(100) + "b".repeat(50);
    expect(lerFiltro({ q: longa }).q).toBe("a".repeat(100));
  });
});

describe("lerTextoBusca", () => {
  it("tira os espaços das pontas; sem parâmetro, vazio", () => {
    expect(lerTextoBusca("  ana  ")).toBe("ana");
    expect(lerTextoBusca(undefined)).toBe("");
  });

  it("parâmetro repetido: usa o primeiro", () => {
    expect(lerTextoBusca(["ana", "bia"])).toBe("ana");
  });

  it(`corta em ${LIMITE_BUSCA} caracteres`, () => {
    expect(lerTextoBusca("x".repeat(150))).toBe("x".repeat(100));
  });
});

describe("normalizarBusca", () => {
  it("sem acento e sem diferença de maiúsculas", () => {
    expect(normalizarBusca("Conceição ÁRVORE")).toBe("conceicao arvore");
  });
});

describe("palavrasDaBusca", () => {
  it("separa por espaços e pontuação, sem acento e em minúsculas", () => {
    expect(palavrasDaBusca("  Palmeiras,220  Conceição.1-480 ")).toEqual(["palmeiras", "220", "conceicao", "1", "480"]);
  });

  it("só espaços ou pontuação: nenhuma palavra", () => {
    expect(palavrasDaBusca(" , . - ")).toEqual([]);
  });
});

describe("filtrarObras: busca por palavras", () => {
  const palmeiras = obra({ nomeCliente: "Marina Costa", endereco: "Rua das Palmeiras, 220" });
  const joao = obra({ nomeCliente: "João Ribeiro", endereco: "Rua Tiradentes, 712" });
  const conceicao = obra({ nomeCliente: "Ana Lúcia", endereco: "Av. Conceição, 1.480" });
  const lista = [palmeiras, joao, conceicao];
  const busca = (q: string) => ids(filtrarObras(lista, { q, situacao: "em-andamento" }).obras);

  it("\"palmeiras 220\" acha \"Rua das Palmeiras, 220\" (a vírgula não atrapalha)", () => {
    expect(busca("palmeiras 220")).toEqual(ids([palmeiras]));
  });

  it("em qualquer ordem", () => {
    expect(busca("220 palmeiras")).toEqual(ids([palmeiras]));
  });

  it("uma palavra no nome e outra no endereço", () => {
    expect(busca("joao tiradentes")).toEqual(ids([joao]));
  });

  it("todas as palavras precisam aparecer", () => {
    expect(busca("palmeiras 712")).toEqual([]);
  });

  it("pontuação digitada também separa palavras (\"1.480\" acha \"1.480\")", () => {
    expect(busca("conceicao, 1.480")).toEqual(ids([conceicao]));
  });

  it("busca só com pontuação não filtra nada", () => {
    expect(busca(" , ")).toEqual(ids(lista));
  });
});

describe("filtrarObras", () => {
  const atrasada = obra({ tipoSituacao: "atrasada" });
  const emRisco = obra({ tipoSituacao: "em_risco" });
  const noPrazo = obra({ tipoSituacao: "no_prazo" });
  // Em Instalação: já entregue, mas ainda não concluída.
  const entregue = obra({ etapa: "instalacao", tipoSituacao: "entregue_com_atraso" });
  const concluida = obra({ etapa: "concluida", tipoSituacao: "entregue_no_prazo" });
  const todas = [atrasada, emRisco, noPrazo, entregue, concluida];

  it("Em andamento (padrão): todas as não concluídas, inclusive as entregues em Instalação", () => {
    expect(ids(filtrarObras(todas, { q: "", situacao: "em-andamento" }).obras)).toEqual(
      ids([atrasada, emRisco, noPrazo, entregue]),
    );
  });

  it("cada filtro de situação", () => {
    const de = (situacao: Parameters<typeof filtrarObras>[1]["situacao"]) =>
      ids(filtrarObras(todas, { q: "", situacao }).obras);
    expect(de("atrasadas")).toEqual(ids([atrasada]));
    expect(de("em-risco")).toEqual(ids([emRisco]));
    expect(de("no-prazo")).toEqual(ids([noPrazo]));
    expect(de("concluidas")).toEqual(ids([concluida]));
  });

  it("contagens de cada filtro (a entregue em Instalação só conta em Em andamento)", () => {
    expect(filtrarObras(todas, { q: "", situacao: "em-andamento" }).contagens).toEqual({
      "em-andamento": 4,
      atrasadas: 1,
      "em-risco": 1,
      "no-prazo": 1,
      concluidas: 1,
    });
  });

  it("busca pelo cliente ou pelo endereço, sem acento e sem diferença de maiúsculas", () => {
    const joao = obra({ nomeCliente: "João Ribeiro", endereco: "Rua Tiradentes, 712" });
    const conceicao = obra({ nomeCliente: "Ana Lúcia", endereco: "Av. Conceição, 1.480" });
    const outra = obra({ nomeCliente: "Marina", endereco: "Rua das Palmeiras" });
    const lista = [joao, conceicao, outra];
    const busca = (q: string) => ids(filtrarObras(lista, { q, situacao: "em-andamento" }).obras);
    expect(busca("JOAO")).toEqual(ids([joao]));
    expect(busca("conceicao")).toEqual(ids([conceicao]));
    expect(busca("lucia")).toEqual(ids([conceicao]));
    expect(busca("rua")).toEqual(ids([joao, outra]));
    expect(busca("nada disso")).toEqual([]);
  });

  it("as contagens já consideram a busca", () => {
    const ana = obra({ nomeCliente: "Ana", tipoSituacao: "atrasada" });
    const bia = obra({ nomeCliente: "Bia", tipoSituacao: "atrasada" });
    expect(filtrarObras([ana, bia], { q: "ana", situacao: "em-andamento" }).contagens.atrasadas).toBe(1);
  });
});

describe("agruparPorCliente", () => {
  it("um grupo por cliente, em ordem alfabética pt-BR (acentos e maiúsculas não atrapalham)", () => {
    const bia = obra({ clienteId: "b", nomeCliente: "beatriz" });
    const alvaro = obra({ clienteId: "a", nomeCliente: "Álvaro" });
    const carla = obra({ clienteId: "c", nomeCliente: "Carla" });
    expect(agruparPorCliente([carla, bia, alvaro]).map((g) => g.nomeCliente)).toEqual(["Álvaro", "beatriz", "Carla"]);
  });

  it("as obras do mesmo cliente ficam juntas, na ordem em que vieram (mais recentes primeiro)", () => {
    const recente = obra({ clienteId: "m", nomeCliente: "Marina" });
    const outra = obra({ clienteId: "j", nomeCliente: "João" });
    const antiga = obra({ clienteId: "m", nomeCliente: "Marina" });
    const grupos = agruparPorCliente([recente, outra, antiga]);
    expect(grupos.map((g) => [g.clienteId, ids(g.obras)])).toEqual([
      ["j", ids([outra])],
      ["m", ids([recente, antiga])],
    ]);
  });

  it("dois clientes com o mesmo nome ficam em grupos separados (agrupa pelo id)", () => {
    const a = obra({ clienteId: "1", nomeCliente: "Ana" });
    const b = obra({ clienteId: "2", nomeCliente: "Ana" });
    expect(agruparPorCliente([a, b])).toHaveLength(2);
  });
});

describe("hrefObras", () => {
  it("limpar a busca (\"Limpar busca\" no celular): tira o q e mantém a situação", () => {
    expect(hrefObras({ q: "", situacao: "atrasadas" })).toBe("/obras?situacao=atrasadas");
    expect(hrefObras({ q: "", situacao: "em-andamento" })).toBe("/obras");
  });

  it("o padrão não vai na URL", () => {
    expect(hrefObras({ q: "", situacao: "em-andamento" })).toBe("/obras");
  });

  it("situação e busca (codificada)", () => {
    expect(hrefObras({ q: "", situacao: "em-risco" })).toBe("/obras?situacao=em-risco");
    expect(hrefObras({ q: "João & Cia", situacao: "atrasadas" })).toBe(
      "/obras?q=Jo%C3%A3o+%26+Cia&situacao=atrasadas",
    );
  });
});

describe("ordenarAtrasadasPrimeiro (dentro de cada grupo de cliente)", () => {
  type O = ObraFiltravel & { id: string; dataEntrega: string };
  const o = (tipoSituacao: ObraFiltravel["tipoSituacao"], dataEntrega: string): O => ({
    ...obra({ clienteId: "x", nomeCliente: "X", tipoSituacao }),
    dataEntrega,
  });
  const HOJE = "2026-11-18";

  it("primeiro as atrasadas com entrega vencida (contrato mais antigo no topo), depois as outras atrasadas, depois o resto na ordem em que vieram", () => {
    const noPrazo = o("no_prazo", "2026-12-20");
    const medicaoAtrasada = o("atrasada", "2026-12-30");
    const vencidaRecente = o("atrasada", "2026-11-16");
    const risco = o("em_risco", "2026-12-01");
    const vencidaAntiga = o("atrasada", "2026-11-02");
    const resultado = ordenarAtrasadasPrimeiro([noPrazo, medicaoAtrasada, vencidaRecente, risco, vencidaAntiga], HOJE);
    expect(ids(resultado)).toEqual(ids([vencidaAntiga, vencidaRecente, medicaoAtrasada, noPrazo, risco]));
  });

  it("no próprio dia da entrega não conta como vencida", () => {
    const hoje = o("atrasada", HOJE);
    const vencida = o("atrasada", "2026-11-17");
    expect(ids(ordenarAtrasadasPrimeiro([hoje, vencida], HOJE))).toEqual(ids([vencida, hoje]));
  });

  it("ordenar antes de agrupar: a ordem fica dentro de cada grupo", () => {
    const recente = o("no_prazo", "2026-12-20");
    const vencida = o("atrasada", "2026-11-10");
    const grupos = agruparPorCliente(ordenarAtrasadasPrimeiro([recente, vencida], HOJE));
    expect(ids(grupos[0].obras)).toEqual(ids([vencida, recente]));
  });
});
