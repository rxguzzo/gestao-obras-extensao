import Link from "next/link";
import type { ReactNode } from "react";
import { IconeCamera, IconeChevronDireita, IconeChevronEsquerda } from "@/components/icones";
import { assinarCaminhos, type Foto } from "@/lib/fotos/dados";
import { contagemPorEtapa, hrefDaGaleria, paginar } from "@/lib/fotos/galeria";
import { formatarData } from "@/lib/obras/datas";
import { rotuloEtapa, type Etapa } from "@/lib/obras/etapas";
import { EnviarFotos } from "./enviar-fotos";
import { GradeFotos, type FotoNaTela } from "./grade-fotos";

// Aba Fotos da ficha (Etapa 4; mockup docs/mockups/fotos; DESIGN.md, "Aba Fotos").
// - "Todas" por padrão e uma pílula por etapa que TEM foto, com a contagem
//   (lib/fotos/galeria.ts); o filtro e a página ficam na URL;
// - as mais recentes primeiro, 12 por página;
// - links assinados (10 minutos) gerados numa chamada só: as miniaturas da
//   página e as fotos grandes de todo o filtro (a ampliada percorre todas).
// Obra concluída: tudo continua liberado (decisão de projeto, 15/12/2026).

type Props = {
  obraId: string;
  etapaAtual: Etapa;
  fotos: Foto[]; // todas da obra, já em ordem
  filtro: Etapa | null;
  pagina: number;
  aviso?: ReactNode; // faixa "Fotos atualizadas." (?fotos=1)
};

export async function AbaFotos({ obraId, etapaAtual, fotos, filtro, pagina, aviso }: Props) {
  const contagem = contagemPorEtapa(fotos);
  // Um filtro sem fotos (ex.: a última da etapa foi excluída) volta a "Todas".
  const filtroValido = filtro && contagem.some((item) => item.etapa === filtro) ? filtro : null;
  const doFiltro = filtroValido ? fotos.filter((foto) => foto.etapa === filtroValido) : fotos;
  const paginaAtual = paginar(doFiltro, pagina);

  const links = await assinarCaminhos([
    ...paginaAtual.itens.map((foto) => foto.caminhoMiniatura),
    ...doFiltro.map((foto) => foto.caminho),
  ]);
  const naTela: FotoNaTela[] = doFiltro.map((foto) => ({
    id: foto.id,
    miniatura: links.get(foto.caminhoMiniatura) ?? null,
    grande: links.get(foto.caminho) ?? null,
    etapa: foto.etapa,
    rotuloEtapa: rotuloEtapa(foto.etapa),
    data: formatarData(foto.registradaEm),
    capa: foto.capa,
    largura: foto.largura,
    altura: foto.altura,
  }));
  const volta = { filtroEtapa: filtroValido ?? "", pagina: String(paginaAtual.pagina) };

  return (
    // id="fotos": as actions voltam para cá (#fotos).
    <section id="fotos" aria-labelledby="titulo-fotos" className="mb-6 scroll-mt-6 rounded-xl border border-line bg-surface p-4 min-[900px]:p-6">
      <div className="flex flex-col gap-4 min-[900px]:flex-row min-[900px]:items-start min-[900px]:justify-between">
        <div>
          <h2 id="titulo-fotos" className="flex items-center gap-2.5 text-xl font-bold">
            <span className="flex size-9 items-center justify-center rounded-lg bg-bronze-soft text-bronze-strong [&_svg]:size-5">
              <IconeCamera />
            </span>
            Fotos da obra
          </h2>
          <p className="mt-1 text-sm text-muted min-[900px]:ml-[46px]">
            Antes e depois, medições e o andamento, organizados por etapa.
          </p>
        </div>
        {fotos.length > 0 && <EnviarFotos obraId={obraId} etapaAtual={etapaAtual} />}
      </div>

      {aviso}

      {fotos.length === 0 ? (
        <div className="px-4 pt-10 pb-6 text-center">
          <span className="mx-auto mb-3.5 flex size-16 items-center justify-center rounded-full bg-bronze-soft text-bronze-strong [&_svg]:size-7">
            <IconeCamera />
          </span>
          <h3 className="text-lg font-bold">Nenhuma foto desta obra ainda</h3>
          <p className="mx-auto mt-1.5 mb-4 max-w-md text-sm text-muted">
            Registre o contramarco, a medição e o andamento. No celular, dá para tirar a foto na hora ou escolher da
            galeria.
          </p>
          <div className="mx-auto w-fit">
            <EnviarFotos obraId={obraId} etapaAtual={etapaAtual} />
          </div>
          <p className="mt-3 text-sm text-muted">Até 20 fotos por vez. Elas são reduzidas antes do envio.</p>
        </div>
      ) : (
        <>
          <nav
            aria-label="Filtrar fotos por etapa"
            className="-mx-4 mt-4 mb-4 overflow-x-auto border-b border-line px-4 pb-4 [scrollbar-width:none] min-[900px]:mx-0 min-[900px]:mt-5 min-[900px]:px-0"
          >
            <ul className="flex w-max gap-2">
              <Pilula href={hrefDaGaleria(obraId, null, 1)} ativa={!filtroValido} rotulo="Todas" total={fotos.length} />
              {contagem.map((item) => (
                <Pilula
                  key={item.etapa}
                  href={hrefDaGaleria(obraId, item.etapa, 1)}
                  ativa={item.etapa === filtroValido}
                  rotulo={item.rotulo}
                  total={item.total}
                />
              ))}
            </ul>
          </nav>

          <GradeFotos
            obraId={obraId}
            fotos={naTela}
            inicio={paginaAtual.inicio}
            fim={paginaAtual.inicio + paginaAtual.itens.length}
            volta={volta}
          />

          {paginaAtual.totalPaginas > 1 && (
            <nav aria-label="Páginas de fotos" className="mt-5 flex items-center justify-center gap-3 text-sm text-muted">
              <LinkPagina
                href={paginaAtual.pagina > 1 ? hrefDaGaleria(obraId, filtroValido, paginaAtual.pagina - 1, "fotos") : null}
                rotulo="Página anterior"
              >
                <IconeChevronEsquerda />
              </LinkPagina>
              <span className="tabular-nums">
                <span className="font-semibold text-ink">{paginaAtual.pagina}</span> de {paginaAtual.totalPaginas} ·{" "}
                {doFiltro.length} fotos
              </span>
              <LinkPagina
                href={
                  paginaAtual.pagina < paginaAtual.totalPaginas
                    ? hrefDaGaleria(obraId, filtroValido, paginaAtual.pagina + 1, "fotos")
                    : null
                }
                rotulo="Próxima página"
              >
                <IconeChevronDireita />
              </LinkPagina>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function Pilula({ href, ativa, rotulo, total }: { href: string; ativa: boolean; rotulo: string; total: number }) {
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={ativa ? "page" : undefined}
        className={`flex h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze ${
          ativa
            ? "border-bronze-strong bg-bronze-strong text-white min-[900px]:border-ink min-[900px]:bg-ink"
            : "border-line bg-surface text-ink hover:bg-bronze-soft"
        }`}
      >
        {rotulo}
        <span
          className={`rounded-full px-2 text-xs tabular-nums ${ativa ? "bg-white/15 text-white" : "bg-bg text-muted"}`}
          aria-label={`${total} ${total === 1 ? "foto" : "fotos"}`}
        >
          {total}
        </span>
      </Link>
    </li>
  );
}

function LinkPagina({ href, rotulo, children }: { href: string | null; rotulo: string; children: ReactNode }) {
  const classe =
    "flex size-11 items-center justify-center rounded-lg border border-line bg-surface text-ink [&_svg]:size-5";
  if (!href)
    return (
      <span role="link" aria-disabled="true" aria-label={rotulo} className={`${classe} opacity-40`}>
        {children}
      </span>
    );
  return (
    <Link href={href} aria-label={rotulo} className={`${classe} hover:bg-bronze-soft focus-visible:outline-2 focus-visible:outline-bronze`}>
      {children}
    </Link>
  );
}
