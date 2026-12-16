import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DiaDaAgenda } from "@/lib/agenda/eventos";
import { diasDaSemana } from "@/lib/agenda/semana";
import { ConteudoAgenda } from "./partes";

// Semana e Lista sem JavaScript: sem ?visao, as duas vêm no HTML e o CSS
// mostra uma por tamanho de tela. A que não vale fica com display:none
// (classe "hidden"), que tira o conteúdo do leitor de tela e do Tab: os
// mesmos eventos nunca são percorridos duas vezes.

const HREF = "/obras/o1?aba=compras";
const dias: DiaDaAgenda[] = diasDaSemana("2026-12-14").map((data) => ({
  data,
  eventos:
    data === "2026-12-15"
      ? [
          {
            chave: "o1-chegada-c1",
            tipo: "chegada",
            estado: "previsto",
            obraId: "o1",
            cliente: "Ana",
            endereco: "Rua A, 1",
            detalhe: "Vidro",
            href: HREF,
          },
        ]
      : [],
}));

function html(visao: "semana" | "lista" | null) {
  return renderToStaticMarkup(
    <ConteudoAgenda
      dias={dias}
      total={1}
      hoje="2026-12-15"
      segunda="2026-12-14"
      semanaAtual="2026-12-14"
      visao={visao}
      parcelas={false}
    />,
  );
}

const vezes = (texto: string, trecho: string) => texto.split(trecho).length - 1;

// As classes do contêiner de cada visão (data-visao="...").
function classesDe(texto: string, visao: string): string[] {
  const achado = new RegExp(`data-visao="${visao}" class="([^"]*)"`).exec(texto);
  return achado ? achado[1].split(" ") : [];
}

describe("Semana e Lista sem JavaScript", () => {
  it("sem escolha: as duas vêm, cada uma escondida (display:none) no tamanho em que não vale", () => {
    const texto = html(null);
    const semana = classesDe(texto, "semana");
    const lista = classesDe(texto, "lista");
    // Semana: escondida no celular, visível a partir de 900px.
    expect(semana).toEqual(expect.arrayContaining(["hidden", "min-[900px]:block"]));
    // Lista: visível no celular, escondida a partir de 900px.
    expect(lista).toContain("min-[900px]:hidden");
    expect(lista).not.toContain("hidden");
    // O evento aparece uma vez em cada visão, e nenhuma terceira vez.
    expect(vezes(texto, `href="${HREF}"`)).toBe(2);
  });

  it("com ?visao=lista: só a Lista vem no HTML", () => {
    const texto = html("lista");
    expect(texto).not.toContain("data-visao");
    expect(texto).toContain('aria-label="Compromissos por dia"');
    expect(texto).not.toContain('aria-label="Dias da semana"');
    expect(vezes(texto, `href="${HREF}"`)).toBe(1);
  });

  it("com ?visao=semana: só a Semana vem no HTML", () => {
    const texto = html("semana");
    expect(texto).not.toContain("data-visao");
    expect(texto).toContain('aria-label="Dias da semana"');
    expect(texto).not.toContain('aria-label="Compromissos por dia"');
    expect(vezes(texto, `href="${HREF}"`)).toBe(1);
  });

  it("a alternância Semana/Lista também não se repete para o leitor de tela", () => {
    const texto = html(null);
    // Duas versões do controle, uma escondida em cada tamanho de tela.
    expect(texto).toContain('<div class="min-[900px]:hidden"><nav aria-label="Visualização"');
    expect(texto).toContain('<div class="hidden min-[900px]:block"><nav aria-label="Visualização"');
    expect(vezes(html("lista"), 'aria-label="Visualização"')).toBe(1);
  });

  it("o dia de hoje vem marcado (aria-current=date e o selo Hoje)", () => {
    const texto = html("semana");
    expect(vezes(texto, 'aria-current="date"')).toBe(1);
    expect(texto).toContain(">Hoje</span>");
  });
});

describe("dias cheios na Semana", () => {
  const evento = (i: number) => ({
    chave: `o${i}-entrega`,
    tipo: "entrega" as const,
    estado: "previsto" as const,
    obraId: `o${i}`,
    cliente: `Cliente ${i}`,
    endereco: `Rua ${i}`,
    detalhe: null,
    href: `/obras/o${i}`,
  });
  const cheia: DiaDaAgenda[] = diasDaSemana("2026-12-07").map((data) => ({
    data,
    eventos: data === "2026-12-08" ? [1, 2, 3, 4, 5, 6].map(evento) : data === "2026-12-09" ? [1, 2, 3, 4].map(evento) : [],
  }));
  const render = (visao: "semana" | "lista") =>
    renderToStaticMarkup(
      <ConteudoAgenda dias={cheia} total={10} hoje="2026-12-15" segunda="2026-12-07" semanaAtual="2026-12-14" visao={visao} parcelas={false} />,
    );

  it("com 6 no dia, a Semana mostra 4 e o link + 2 para a Lista, já no dia", () => {
    const texto = render("semana");
    expect(texto).toContain('href="/obras/o4"');
    expect(texto).not.toContain('href="/obras/o5"');
    expect(texto).not.toContain('href="/obras/o6"');
    expect(texto).toContain('href="/agenda?semana=2026-12-07&amp;visao=lista#dia-2026-12-08"');
    expect(texto).toContain("+ 2 compromissos");
    // O dia com 4 não ganha o link.
    expect(vezes(texto, "visao=lista#dia-")).toBe(1);
  });

  it("a Lista mostra todos e tem a âncora de cada dia", () => {
    const texto = render("lista");
    expect(texto).toContain('href="/obras/o6"');
    expect(texto).toContain('id="dia-2026-12-08"');
    expect(texto).not.toContain("+ 2 compromissos");
  });
});
