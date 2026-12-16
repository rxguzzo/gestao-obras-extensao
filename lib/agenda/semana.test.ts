import { describe, expect, it } from "vitest";
import { hojeEmSaoPaulo } from "../obras/datas";
import {
  ancoraDoDia,
  diasDaSemana,
  hrefAgenda,
  hrefMaisDoDia,
  LIMITE_POR_DIA,
  limitarEventosDoDia,
  textoMais,
  lerFiltroParcelas,
  lerSemana,
  lerVisao,
  rotuloCabecalhoDia,
  rotuloDiaDaLista,
  textoQuantidade,
  rotuloIntervalo,
  segundaDaSemana,
} from "./semana";

describe("segundaDaSemana", () => {
  it("de uma quarta volta para a segunda da mesma semana", () => {
    expect(segundaDaSemana("2026-12-16")).toBe("2026-12-14");
  });
  it("a própria segunda é o começo da semana", () => {
    expect(segundaDaSemana("2026-12-14")).toBe("2026-12-14");
  });
  it("o domingo pertence à semana que começou na segunda anterior", () => {
    expect(segundaDaSemana("2026-12-20")).toBe("2026-12-14");
  });
  it("atravessa o mês", () => {
    expect(segundaDaSemana("2026-12-02")).toBe("2026-11-30");
  });
  it("atravessa o ano", () => {
    expect(segundaDaSemana("2027-01-03")).toBe("2026-12-28");
    expect(segundaDaSemana("2027-01-01")).toBe("2026-12-28");
  });
});

describe("virada do dia em São Paulo", () => {
  it("23h30 de domingo em São Paulo (02h30 em UTC, já segunda) ainda é a semana do domingo", () => {
    const hoje = hojeEmSaoPaulo(new Date("2026-12-21T02:30:00Z"));
    expect(hoje).toBe("2026-12-20");
    expect(lerSemana(undefined, hoje)).toBe("2026-12-14");
  });
  it("meia-noite de segunda em São Paulo (03h em UTC) já é a semana nova", () => {
    const hoje = hojeEmSaoPaulo(new Date("2026-12-21T03:00:00Z"));
    expect(hoje).toBe("2026-12-21");
    expect(lerSemana(undefined, hoje)).toBe("2026-12-21");
  });
});

describe("lerSemana", () => {
  const hoje = "2026-12-16";
  it("sem parâmetro, a semana de hoje", () => {
    expect(lerSemana(undefined, hoje)).toBe("2026-12-14");
  });
  it("qualquer dia leva à segunda da semana dele", () => {
    expect(lerSemana("2027-01-01", hoje)).toBe("2026-12-28");
  });
  it("data inválida, fora do período ou malformada volta para a semana de hoje", () => {
    for (const ruim of ["2026-02-30", "abc", "", "2026-12-1", "1999-12-01", "2200-01-01"]) {
      expect(lerSemana(ruim, hoje)).toBe("2026-12-14");
    }
  });
  it("parâmetro repetido usa o primeiro", () => {
    expect(lerSemana(["2026-12-01", "2026-12-20"], hoje)).toBe("2026-11-30");
  });
});

describe("diasDaSemana", () => {
  it("devolve os 7 dias, de segunda a domingo, atravessando o ano", () => {
    expect(diasDaSemana("2026-12-28")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });
});

describe("rotuloIntervalo", () => {
  it("no mesmo mês", () => {
    expect(rotuloIntervalo("2026-12-14")).toBe("14 a 20 de dezembro de 2026");
  });
  it("atravessando o mês", () => {
    expect(rotuloIntervalo("2026-11-30")).toBe("30 de novembro a 6 de dezembro de 2026");
  });
  it("atravessando o ano", () => {
    expect(rotuloIntervalo("2026-12-28")).toBe("28 de dezembro de 2026 a 3 de janeiro de 2027");
  });
});

describe("lerVisao e lerFiltroParcelas", () => {
  it("visão: só semana ou lista; o resto é null (cada tela decide o padrão)", () => {
    expect(lerVisao("semana")).toBe("semana");
    expect(lerVisao("lista")).toBe("lista");
    expect(lerVisao(["lista", "semana"])).toBe("lista");
    expect(lerVisao("tabela")).toBeNull();
    expect(lerVisao(undefined)).toBeNull();
  });
  it("parcelas só com ?parcelas=1", () => {
    expect(lerFiltroParcelas("1")).toBe(true);
    expect(lerFiltroParcelas("0")).toBe(false);
    expect(lerFiltroParcelas(undefined)).toBe(false);
    expect(lerFiltroParcelas(["1"])).toBe(true);
  });
});

describe("hrefAgenda", () => {
  it("a semana atual, sem visão e sem parcelas, é o endereço limpo", () => {
    expect(hrefAgenda({ semana: null, visao: null, parcelas: false })).toBe("/agenda");
  });
  it("leva a semana, a visão e o filtro juntos", () => {
    expect(hrefAgenda({ semana: "2026-12-21", visao: "lista", parcelas: true })).toBe(
      "/agenda?semana=2026-12-21&visao=lista&parcelas=1",
    );
  });
});

describe("rotuloDiaDaLista", () => {
  const hoje = "2026-12-31";
  it("Hoje e Amanhã (também na virada do ano)", () => {
    expect(rotuloDiaDaLista("2026-12-31", hoje)).toBe("Hoje");
    expect(rotuloDiaDaLista("2027-01-01", hoje)).toBe("Amanhã");
  });
  it("os outros dias com o dia da semana", () => {
    expect(rotuloDiaDaLista("2027-01-02", hoje)).toBe("sáb, 02/01");
    expect(rotuloDiaDaLista("2026-12-29", hoje)).toBe("ter, 29/12");
  });
});

describe("rotuloCabecalhoDia e textoQuantidade", () => {
  it("dia da semana e dia com o mês curto (coluna da Semana)", () => {
    expect(rotuloCabecalhoDia("2026-12-14")).toEqual({ semana: "seg", dia: "14 dez" });
    expect(rotuloCabecalhoDia("2027-01-03")).toEqual({ semana: "dom", dia: "3 jan" });
  });
  it("quantidade de compromissos", () => {
    expect(textoQuantidade(0)).toBe("Sem compromissos");
    expect(textoQuantidade(1)).toBe("1 compromisso");
    expect(textoQuantidade(3)).toBe("3 compromissos");
  });
});

describe("dias cheios na Semana", () => {
  const itens = (n: number) => Array.from({ length: n }, (_, i) => `e${i + 1}`);

  it("até 4 compromissos: todos à vista, sem o link", () => {
    expect(LIMITE_POR_DIA).toBe(4);
    expect(limitarEventosDoDia(itens(4))).toEqual({ visiveis: itens(4), restantes: 0 });
    expect(limitarEventosDoDia([])).toEqual({ visiveis: [], restantes: 0 });
  });

  it("a partir de 5: os 4 primeiros (na ordem do dia) e quantos sobram", () => {
    expect(limitarEventosDoDia(itens(5))).toEqual({ visiveis: itens(4), restantes: 1 });
    expect(limitarEventosDoDia(itens(9))).toEqual({ visiveis: itens(4), restantes: 5 });
  });

  it("texto do link, com singular e plural", () => {
    expect(textoMais(1)).toBe("+ 1 compromisso");
    expect(textoMais(5)).toBe("+ 5 compromissos");
  });

  it("o link abre a Lista da mesma semana, já no dia, mantendo o filtro", () => {
    expect(ancoraDoDia("2026-12-08")).toBe("dia-2026-12-08");
    expect(hrefMaisDoDia("2026-12-08", { semana: "2026-12-07", parcelas: true })).toBe(
      "/agenda?semana=2026-12-07&visao=lista&parcelas=1#dia-2026-12-08",
    );
    // Na semana atual, sem ?semana= (como os outros links).
    expect(hrefMaisDoDia("2026-12-16", { semana: null, parcelas: false })).toBe("/agenda?visao=lista#dia-2026-12-16");
  });
});
