import { describe, expect, it } from "vitest";
import type { CompraNaObra } from "../compras/dados";
import type { Obra } from "../obras/dados";
import { montarCsv } from "./csv";
import {
  CONJUNTOS,
  ehConjunto,
  nomeDoArquivo,
  planilhaClientes,
  planilhaCompras,
  planilhaMateriais,
  planilhaObras,
  planilhaParcelas,
} from "./conjuntos";

const HOJE = "2026-12-05";

function obra(parcial: Partial<Obra> & { id: string }): Obra {
  return {
    clienteId: "c1",
    nomeCliente: "Ana Lúcia Prado",
    endereco: "Rua das Palmeiras, 220",
    valorFechado: "12500.00",
    etapa: "producao",
    dataContramarco: "2026-11-01",
    dataMedicao: "2026-11-05",
    dataInicioProducao: "2026-11-20",
    dataEntrega: "2026-12-20",
    dataInicioProducaoReal: "2026-11-19",
    dataEntregaReal: null,
    cadastradaEm: "2026-10-30",
    ...parcial,
  };
}

function compra(parcial: Partial<CompraNaObra>): CompraNaObra {
  return {
    id: "k1",
    materialId: "m1",
    nomeMaterial: "Vidro",
    prazoDias: 10,
    ajustada: null,
    pedido: "2026-11-08",
    chegada: "2026-11-18",
    valor: null,
    dataIniciar: "2026-11-10",
    origem: "calculada",
    chegariaTarde: false,
    ...parcial,
  };
}

describe("ehConjunto e nomeDoArquivo", () => {
  it("só os 4 conjuntos", () => {
    expect(["clientes", "obras", "compras", "materiais"].every(ehConjunto)).toBe(true);
    expect(ehConjunto("usuarios")).toBe(false);
    expect(ehConjunto("constructor")).toBe(false);
  });

  it("gestao-obras-<conjunto>-<aaaa-mm-dd>.csv", () => {
    expect(nomeDoArquivo("obras", HOJE)).toBe("gestao-obras-obras-2026-12-05.csv");
  });
});

describe("planilhaClientes", () => {
  it("telefone formatado, data dd/mm/aaaa, vazios como null", () => {
    const { linhas } = planilhaClientes([
      { nome: "Ana", telefone: "11995678905", observacoes: "Prefere\nWhatsApp", cadastradoEm: "2026-11-02" },
      { nome: "Bruno", telefone: null, observacoes: null, cadastradoEm: "2026-11-03" },
    ]);
    expect(linhas).toEqual([
      ["Ana", "(11) 99567-8905", "Prefere\nWhatsApp", "02/11/2026"],
      ["Bruno", null, null, "03/11/2026"],
    ]);
  });
});

describe("planilhaMateriais", () => {
  it("prazo como número", () => {
    expect(planilhaMateriais([{ nome: "Vidro", prazoDias: 10 }]).linhas).toEqual([["Vidro", 10]]);
  });
});

describe("planilhaObras", () => {
  it("valor com vírgula decimal (sem R$), etapa e situação em português, datas dd/mm/aaaa", () => {
    const o = obra({ id: "o1" });
    const { colunas, linhas } = planilhaObras([o], new Map([["o1", [compra({})]]]), HOJE);
    expect(colunas).toHaveLength(linhas[0].length);
    expect(linhas[0]).toEqual([
      "Ana Lúcia Prado",
      "Rua das Palmeiras, 220",
      "12500,00",
      "Produção",
      "No prazo",
      "01/11/2026",
      "05/11/2026",
      "20/11/2026",
      "19/11/2026",
      "20/12/2026",
      null,
      "30/10/2026",
    ]);
  });

  it("inclui as concluídas; ordem: cliente A–Z e, no cliente, a mais recente primeiro", () => {
    const obras = [
      obra({ id: "o1", nomeCliente: "Bruno", cadastradaEm: "2026-10-01" }),
      obra({ id: "o2", nomeCliente: "Álvaro", cadastradaEm: "2026-10-01", etapa: "concluida", dataEntregaReal: "2026-12-01" }),
      obra({ id: "o3", nomeCliente: "Bruno", cadastradaEm: "2026-11-01" }),
    ];
    const { linhas } = planilhaObras(obras, new Map(), HOJE);
    expect(linhas.map((l) => [l[0], l[11]])).toEqual([
      ["Álvaro", "01/10/2026"],
      ["Bruno", "01/11/2026"],
      ["Bruno", "01/10/2026"],
    ]);
    expect(linhas[0][3]).toBe("Concluída");
    expect(linhas[0][4]).toBe("Entregue no prazo");
  });
});

describe("planilhaCompras", () => {
  it("uma linha por compra, com a obra, o estado e a origem da data", () => {
    const o = obra({ id: "o1", etapa: "planejamento_compras", dataInicioProducaoReal: null });
    const compras = [
      compra({ id: "k1", chegada: null, pedido: null, dataIniciar: "2026-12-01", origem: "ajustada", ajustada: "2026-12-01", valor: "4250.50" }),
      compra({ id: "k2", nomeMaterial: "Alumínio", prazoDias: 7, chegada: null, pedido: null, dataIniciar: null, origem: null }),
    ];
    const { colunas, linhas } = planilhaCompras([o], new Map([["o1", compras]]), HOJE);
    expect(colunas).toHaveLength(10);
    expect(colunas[9]).toEqual({ titulo: "Valor", tipo: "numero" });
    expect(linhas).toEqual([
      ["Ana Lúcia Prado", "Rua das Palmeiras, 220", "Vidro", 10, "01/12/2026", "Ajustada", null, null, "Pedido esquecido", "4250,50"],
      ["Ana Lúcia Prado", "Rua das Palmeiras, 220", "Alumínio", 7, null, "Sem data", null, null, "A pedir", null],
    ]);
  });

  it("obra sem compras não gera linha", () => {
    expect(planilhaCompras([obra({ id: "o1" })], new Map(), HOJE).linhas).toEqual([]);
  });
});

describe("planilhaParcelas", () => {
  it("uma linha por parcela, na ordem das obras e do vencimento, com o valor em vírgula e o estado", () => {
    const o = obra({ id: "o1" });
    const parcelas = new Map([
      [
        "o1",
        [
          { id: "b", valor: "2000.00", vencimento: "2026-12-20", recebidaEm: null },
          { id: "a", valor: "1500.05", vencimento: "2026-11-30", recebidaEm: "2026-12-01" },
          { id: "c", valor: "999.99", vencimento: "2026-12-01", recebidaEm: null },
        ],
      ],
    ]);
    const { colunas, linhas } = planilhaParcelas([o], parcelas, HOJE);
    expect(colunas.map((c) => c.titulo)).toEqual([
      "Cliente",
      "Endereço da obra",
      "Valor",
      "Vencimento",
      "Recebida em",
      "Estado",
    ]);
    expect(colunas[2].tipo).toBe("numero");
    expect(linhas).toEqual([
      ["Ana Lúcia Prado", "Rua das Palmeiras, 220", "1500,05", "30/11/2026", "01/12/2026", "Recebida"],
      ["Ana Lúcia Prado", "Rua das Palmeiras, 220", "999,99", "01/12/2026", null, "Vencida"],
      ["Ana Lúcia Prado", "Rua das Palmeiras, 220", "2000,00", "20/12/2026", null, "A vencer"],
    ]);
  });

  it("parcelas é um dos conjuntos da exportação", () => {
    expect(CONJUNTOS).toContain("parcelas");
    expect(nomeDoArquivo("parcelas", HOJE)).toBe(`gestao-obras-parcelas-${HOJE}.csv`);
  });
});

describe("da planilha ao CSV", () => {
  it("um nome de cliente com fórmula sai protegido; o valor fechado sai como número", () => {
    const { colunas, linhas } = planilhaObras([obra({ id: "o1", nomeCliente: "=HYPERLINK(1)" })], new Map(), HOJE);
    const csv = montarCsv(colunas, linhas);
    const linha = csv.split("\r\n")[1];
    expect(linha.startsWith("'=HYPERLINK(1);Rua das Palmeiras, 220;12500,00;")).toBe(true);
  });
});
