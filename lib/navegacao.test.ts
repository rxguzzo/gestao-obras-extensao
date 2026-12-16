import { describe, expect, it } from "vitest";
import {
  abaAtiva,
  ABAS_CELULAR,
  acoesDoCabecalho,
  BUSCAS,
  EM_BREVE,
  estadoDaBusca,
  iniciais,
  ITENS_MAIS,
  lerMenuRecolhido,
  MENU_APOIO,
  MENU_PRINCIPAL,
  SECOES,
  secaoAtual,
  type ItemMenu,
} from "./navegacao";

describe("secaoAtual", () => {
  it.each([
    ["/", "Início"],
    ["/obras", "Obras"],
    ["/obras/nova", "Obras"],
    ["/obras/123/editar", "Obras"],
    ["/clientes/abc/editar", "Clientes"],
    ["/materiais", "Materiais"],
    ["/exportar", "Exportar dados"],
  ])("%s → %s", (caminho, rotulo) => {
    expect(secaoAtual(caminho)?.rotulo).toBe(rotulo);
  });

  it("não confunde prefixo: /obrasx não é Obras", () => {
    expect(secaoAtual("/obrasx")).toBeNull();
  });
});

// Ordem do menu lateral (15/12/2026): o grupo principal (com o Indicadores
// "Em breve" entre a Agenda e o Financeiro), um separador e o grupo de apoio.
describe("ordem do menu", () => {
  const rotulos = (itens: readonly ItemMenu[]) => itens.map((item) => item.rotulo);

  it("principal: Início, Obras, Agenda, Indicadores (Em breve), Financeiro; apoio: Materiais, Clientes", () => {
    expect(rotulos(MENU_PRINCIPAL)).toEqual(["Início", "Obras", "Agenda", "Indicadores", "Financeiro"]);
    expect(rotulos(MENU_APOIO)).toEqual(["Materiais", "Clientes"]);
    expect(MENU_PRINCIPAL.find((item) => item.rotulo === "Indicadores")).toEqual({ tipo: "em_breve", rotulo: "Indicadores" });
  });

  it("toda seção com rota aparece uma vez no menu; os itens com rota são seções", () => {
    const comRota = [...MENU_PRINCIPAL, ...MENU_APOIO].filter((item) => item.tipo === "secao").map((item) => item.href);
    expect([...comRota].sort()).toEqual(SECOES.map((secao) => secao.href).sort());
  });

  it("Etapa 4: a Agenda é seção com rota; só o Indicadores continua \"Em breve\"", () => {
    expect(EM_BREVE).toEqual(["Indicadores"]);
    expect(secaoAtual("/agenda")).toEqual({ href: "/agenda", rotulo: "Agenda" });
  });

  it("nenhum item \"Em breve\" é também uma seção com rota", () => {
    const rotulosSecoes = SECOES.map((secao) => secao.rotulo) as string[];
    expect(EM_BREVE.filter((item) => rotulosSecoes.includes(item))).toEqual([]);
  });
});

// Celular: barra de abas embaixo e o painel "Mais".
describe("barra de abas do celular", () => {
  it("Início, Obras, Agenda, Financeiro e Mais", () => {
    expect(ABAS_CELULAR.map((aba) => aba.rotulo)).toEqual(["Início", "Obras", "Agenda", "Financeiro"]);
  });

  it("o Mais tem Indicadores (Em breve), Clientes, Materiais e Exportar dados", () => {
    expect(ITENS_MAIS.map((item) => item.rotulo)).toEqual(["Indicadores", "Clientes", "Materiais", "Exportar dados"]);
    expect(ITENS_MAIS[0]).toEqual({ tipo: "em_breve", rotulo: "Indicadores" });
  });

  it.each([
    ["/", "/"],
    ["/obras", "/obras"],
    ["/obras/123", "/obras"],
    ["/agenda", "/agenda"],
    ["/financeiro", "/financeiro"],
    ["/clientes", "mais"],
    ["/clientes/abc/editar", "mais"],
    ["/materiais/novo", "mais"],
    ["/exportar", "mais"],
    ["/obrasx", null],
  ])("aba ativa em %s: %s", (caminho, esperado) => {
    expect(abaAtiva(caminho)).toBe(esperado);
  });
});

describe("iniciais da conta", () => {
  it.each([
    ["Paula", "paula@x.com", "P"],
    ["Paula Ribeiro", "x@x.com", "PR"],
    ["  ana  lúcia de prado ", "x@x.com", "AP"],
    ["Érica", "x@x.com", "É"],
    [null, "demo@example.com", "D"],
    [null, "", "?"],
  ])("%s / %s → %s", (nome, email, esperado) => {
    expect(iniciais(nome, email)).toBe(esperado);
  });
});

describe("menu recolhido (localStorage)", () => {
  it("só \"1\" recolhe; ausente ou qualquer outro valor deixa aberto", () => {
    expect(lerMenuRecolhido("1")).toBe(true);
    expect(lerMenuRecolhido(null)).toBe(false);
    expect(lerMenuRecolhido("true")).toBe(false);
    expect(lerMenuRecolhido("0")).toBe(false);
  });
});

// Ações do cabeçalho do celular e busca da barra do topo (só nas páginas de lista).
describe("acoesDoCabecalho", () => {
  const NOVA_OBRA = { href: "/obras/nova", rotulo: "Nova obra" };
  const NOVO_CLIENTE = { href: "/clientes/novo", rotulo: "Novo cliente" };
  const NENHUMA = { busca: null, criar: null };

  it("Início e /obras: busca de obras e Nova obra", () => {
    expect(acoesDoCabecalho("/")).toEqual({ busca: "obras", criar: NOVA_OBRA });
    expect(acoesDoCabecalho("/obras")).toEqual({ busca: "obras", criar: NOVA_OBRA });
  });

  it("/agenda: sem busca e sem botão de criar (a Agenda não tem ações)", () => {
    expect(acoesDoCabecalho("/agenda")).toEqual(NENHUMA);
  });

  it("/clientes: busca de clientes e Novo cliente", () => {
    expect(acoesDoCabecalho("/clientes")).toEqual({ busca: "clientes", criar: NOVO_CLIENTE });
  });

  it("/materiais: sem busca, só o botão de criar", () => {
    expect(acoesDoCabecalho("/materiais")).toEqual({ busca: null, criar: { href: "/materiais/novo", rotulo: "Novo material" } });
  });

  it.each(["/obras/123", "/obras/nova", "/obras/123/editar", "/clientes/1/editar", "/clientes/novo", "/materiais/novo", "/materiais/2/editar"])(
    "subpágina %s: nenhuma ação (só a conta)",
    (caminho) => {
      expect(acoesDoCabecalho(caminho)).toEqual(NENHUMA);
    },
  );

  it("barra no fim do caminho conta como a mesma página", () => {
    expect(acoesDoCabecalho("/obras/")).toEqual({ busca: "obras", criar: NOVA_OBRA });
    expect(acoesDoCabecalho("/clientes/")).toEqual({ busca: "clientes", criar: NOVO_CLIENTE });
  });

  it("caminho que só começa igual não conta (/obrasx)", () => {
    expect(acoesDoCabecalho("/obrasx")).toEqual(NENHUMA);
  });
});

// Textos e destino de cada busca: o celular e o desktop usam os mesmos.
describe("BUSCAS", () => {
  it("obras: /obras, por cliente ou endereço", () => {
    expect(BUSCAS.obras).toEqual({
      action: "/obras",
      rotulo: "Buscar obras",
      placeholder: "Buscar por cliente ou endereço",
    });
  });

  it("clientes: /clientes, por nome ou telefone", () => {
    expect(BUSCAS.clientes).toEqual({
      action: "/clientes",
      rotulo: "Buscar clientes",
      placeholder: "Buscar por nome ou telefone",
    });
  });
});

// O que o campo de busca mostra em cada página (celular e desktop).
describe("estadoDaBusca", () => {
  it("/obras: o texto buscado e o filtro de situação vão junto", () => {
    expect(estadoDaBusca("/obras", { q: " palmeiras ", situacao: "atrasadas" })).toEqual({
      alvo: "obras",
      q: "palmeiras",
      situacao: "atrasadas",
    });
  });

  it("/obras com o filtro padrão (ou desconhecido): a situação não vai", () => {
    expect(estadoDaBusca("/obras", { q: "", situacao: "qualquercoisa" })).toEqual({ alvo: "obras", q: "", situacao: null });
  });

  it("Início: busca obras, com o campo vazio (o ?q= não é desta página)", () => {
    expect(estadoDaBusca("/", { q: "ana", situacao: "atrasadas" })).toEqual({ alvo: "obras", q: "", situacao: null });
  });

  it("/clientes: busca clientes, com o texto buscado e sem situação", () => {
    expect(estadoDaBusca("/clientes", { q: "ana", situacao: "atrasadas" })).toEqual({
      alvo: "clientes",
      q: "ana",
      situacao: null,
    });
  });

  it("páginas sem busca: null", () => {
    expect(estadoDaBusca("/materiais", { q: "x", situacao: null })).toBeNull();
    expect(estadoDaBusca("/obras/123", { q: "x", situacao: null })).toBeNull();
  });
});
