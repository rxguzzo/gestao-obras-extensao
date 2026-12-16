import { describe, expect, it } from "vitest";
import {
  dataLocalDeTimestamp,
  dataPorExtenso,
  dataNoPeriodo,
  diaDaSemana,
  diasEntre,
  formatarData,
  hojeEmSaoPaulo,
  rotuloDia,
  validarData,
} from "./datas";

describe("validarData", () => {
  it.each(["2026-11-13", "2028-02-29", "2026-12-31", "2026-01-01"])("%s é válida", (data) => {
    expect(validarData(data)).toBe(true);
  });

  it.each([
    "2026-02-29", // 2026 não é bissexto
    "2100-02-29", // múltiplo de 100 que não é de 400: não é bissexto
    "2026-13-01",
    "2026-04-31",
    "2026-00-10",
    "2026-1-5", // formato precisa ter zeros
    "13/11/2026",
    "",
  ])("%j é inválida", (data) => {
    expect(validarData(data)).toBe(false);
  });

  it("2000-02-29 é válida (múltiplo de 400 é bissexto)", () => {
    expect(validarData("2000-02-29")).toBe(true);
  });
});

describe("formatarData", () => {
  it("aaaa-mm-dd → dd/mm/aaaa", () => {
    expect(formatarData("2026-11-13")).toBe("13/11/2026");
  });

  // O bug clássico: new Date("2026-01-01") é meia-noite em UTC, que no
  // Brasil (UTC−3) ainda é 31/12. Como formatarData só reorganiza o texto,
  // o resultado não depende do fuso. O script de teste roda com
  // TZ=America/Sao_Paulo justamente para este caso ser um teste de verdade.
  it("1º de janeiro não vira 31 de dezembro", () => {
    expect(formatarData("2026-01-01")).toBe("01/01/2026");
  });
});

describe("dataLocalDeTimestamp", () => {
  // criado_em é timestamptz: 01:00 em UTC do dia 14 ainda é 22:00 do dia 13
  // em São Paulo. Cortar a string UTC daria o dia errado.
  it("2026-11-14T01:00:00Z é 13/11/2026 em São Paulo", () => {
    expect(dataLocalDeTimestamp("2026-11-14T01:00:00Z")).toBe("2026-11-13");
  });

  it("aceita o formato que o Postgres devolve (+00:00)", () => {
    expect(dataLocalDeTimestamp("2026-11-14T03:00:00+00:00")).toBe("2026-11-14");
  });
});

describe("hojeEmSaoPaulo", () => {
  // Recebe o "agora" como parâmetro (em vez de ler o relógio por dentro)
  // para os testes poderem fixar o instante exato.
  it("02:30 em UTC do dia 14 ainda é dia 13 em São Paulo (23:30)", () => {
    expect(hojeEmSaoPaulo(new Date("2026-11-14T02:30:00Z"))).toBe("2026-11-13");
  });

  it("03:00 em UTC do dia 14 já é meia-noite do dia 14 em São Paulo", () => {
    expect(hojeEmSaoPaulo(new Date("2026-11-14T03:00:00Z"))).toBe("2026-11-14");
  });

  it("virada de ano: 31/12 às 23h em São Paulo ainda é 2026", () => {
    expect(hojeEmSaoPaulo(new Date("2027-01-01T02:00:00Z"))).toBe("2026-12-31");
  });
});

describe("dataNoPeriodo", () => {
  // Datas da obra e das compras ficam entre 2020 e 2100: fora disso, é
  // quase certo erro de digitação (ex.: 0026 em vez de 2026).
  it.each([
    ["2019-12-31", false],
    ["2020-01-01", true],
    ["2100-12-31", true],
    ["2101-01-01", false],
  ])("%s → %s", (data, esperado) => {
    expect(dataNoPeriodo(data)).toBe(esperado);
  });
});

describe("diasEntre", () => {
  it("mesmo dia → 0", () => {
    expect(diasEntre("2026-11-17", "2026-11-17")).toBe(0);
  });

  it("para frente é positivo, para trás é negativo", () => {
    expect(diasEntre("2026-11-17", "2026-11-20")).toBe(3);
    expect(diasEntre("2026-11-20", "2026-11-17")).toBe(-3);
  });

  it("atravessa mês e ano", () => {
    expect(diasEntre("2026-12-30", "2027-01-02")).toBe(3);
  });

  it("fevereiro de ano bissexto tem 29 dias", () => {
    expect(diasEntre("2028-02-28", "2028-03-01")).toBe(2);
    expect(diasEntre("2026-02-28", "2026-03-01")).toBe(1);
  });

  it("não muda no horário de verão antigo (só UTC)", () => {
    // O Brasil teve horário de verão até 2019; em UTC todo dia tem 24h.
    expect(diasEntre("2018-11-03", "2018-11-05")).toBe(2);
  });
});

describe("diaDaSemana e rotuloDia (sem fuso)", () => {
  it("dias conhecidos", () => {
    expect(diaDaSemana("2026-11-19")).toBe("qui");
    expect(diaDaSemana("2026-11-22")).toBe("dom");
    expect(diaDaSemana("2026-11-23")).toBe("seg");
  });

  it("virada de mês e de ano", () => {
    expect(diaDaSemana("2026-12-01")).toBe("ter");
    expect(diaDaSemana("2027-01-01")).toBe("sex");
  });

  it("rótulo do dia: \"qui, 19/11\"", () => {
    expect(rotuloDia("2026-11-19")).toBe("qui, 19/11");
  });
});

describe("dataPorExtenso", () => {
  it("dia da semana por extenso + dia/mês, sem fuso", () => {
    expect(dataPorExtenso("2026-11-18")).toBe("quarta-feira, 18/11");
    expect(dataPorExtenso("2026-11-22")).toBe("domingo, 22/11");
    expect(dataPorExtenso("2026-11-21")).toBe("sábado, 21/11");
  });
});
