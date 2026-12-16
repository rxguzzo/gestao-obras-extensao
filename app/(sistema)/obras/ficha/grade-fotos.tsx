"use client";

// Grade de fotos da aba Fotos e a visualização ampliada (Etapa 4; mockups
// docs/mockups/fotos/01 a 07).
//
// Cada foto é um botão que abre a ampliada; o ⋯ tem "Definir como capa",
// "Mudar etapa" e "Excluir". A ampliada é um <dialog> nativo (prende o foco,
// Esc fecha e o foco volta para a foto clicada), com as setas da tela, as
// setas ← → do teclado e o deslizar no celular, sem biblioteca. Ela percorre
// TODAS as fotos do filtro atual, não só as da página.

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { IconeChevronDireita, IconeChevronEsquerda, IconeEstrela, IconeFechar } from "@/components/icones";
import { MenuMais, OpcaoMenu } from "@/components/menu-mais";
import { direcaoDoGesto, vizinhas } from "@/lib/fotos/ampliada";
import type { Etapa } from "@/lib/obras/etapas";
import { FormularioCapa, FormularioEtapa, FormularioExcluir, type Volta } from "./formularios-foto";

export type FotoNaTela = {
  id: string;
  miniatura: string | null; // link assinado (null se a assinatura falhou)
  grande: string | null;
  etapa: Etapa;
  rotuloEtapa: string;
  data: string; // dd/mm/aaaa
  capa: boolean;
  largura: number; // da foto reduzida (evita o pulo da tela ao carregar)
  altura: number;
};

type Props = {
  obraId: string;
  fotos: FotoNaTela[]; // todas do filtro, já em ordem
  inicio: number; // índice da primeira foto desta página
  fim: number; // índice depois da última
  volta: Volta;
};

export function GradeFotos({ obraId, fotos, inicio, fim, volta }: Props) {
  const [aberta, setAberta] = useState<number | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  function abrir(indice: number) {
    setAberta(indice);
    // A página não rola por trás da ampliada; volta ao fechar (onClose).
    document.documentElement.style.overflow = "hidden";
    dialogo.current?.showModal();
  }

  // Muda quando a capa, a etapa ou a lista mudam: depois de uma ação que deu
  // certo, a grade é montada de novo e o menu ⋯ que estava aberto fecha. Com
  // erro, nada muda e o menu fica aberto com a mensagem.
  const versao = fotos.map((foto) => `${foto.id}:${foto.etapa}:${foto.capa ? 1 : 0}`).join("|");

  return (
    <>
      <ul key={versao} className="grid grid-cols-2 gap-2.5 min-[700px]:grid-cols-3 min-[900px]:gap-4 min-[1100px]:grid-cols-4 min-[1300px]:grid-cols-5">
        {fotos.slice(inicio, fim).map((foto, i) => (
          <li key={foto.id} className="relative rounded-xl border border-line bg-surface">
            <button
              type="button"
              onClick={() => abrir(inicio + i)}
              aria-label={`Ampliar a foto de ${foto.rotuloEtapa}, ${foto.data}`}
              className="block w-full rounded-t-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
            >
              {foto.miniatura ? (
                // <img> e não <Image>: link assinado e privado (ver lib/fotos/dados.ts).
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={foto.miniatura}
                  alt=""
                  width={480}
                  height={360}
                  loading="lazy"
                  className="aspect-[4/3] h-auto w-full rounded-t-[11px] bg-bronze-soft object-cover transition-opacity duration-150 hover:opacity-90"
                />
              ) : (
                <span className="block aspect-[4/3] w-full rounded-t-[11px] bg-bronze-soft" />
              )}
            </button>
            {foto.capa && (
              <span className="pointer-events-none absolute top-2 left-2 flex h-6 items-center gap-1 rounded-full bg-ink/85 px-2 text-xs font-bold text-white min-[900px]:h-7 min-[900px]:px-2.5">
                <IconeEstrela className="size-3.5 fill-[#e6c58f] stroke-[#e6c58f]" />
                Capa
              </span>
            )}
            <div className="absolute top-2 right-2 [&_summary]:bg-surface/95 [&_summary]:shadow-sm">
              <MenuMais rotulo={`Mais ações da foto de ${foto.rotuloEtapa}, ${foto.data}`} folhaNoCelular grupo="menu-foto">
                {!foto.capa && (
                  <OpcaoMenu titulo="Capa da obra">
                    <FormularioCapa obraId={obraId} fotoId={foto.id} volta={volta} />
                  </OpcaoMenu>
                )}
                <OpcaoMenu titulo="Mudar etapa">
                  <FormularioEtapa obraId={obraId} fotoId={foto.id} etapa={foto.etapa} volta={volta} />
                </OpcaoMenu>
                <OpcaoMenu titulo="Excluir foto">
                  <FormularioExcluir obraId={obraId} fotoId={foto.id} volta={volta} />
                </OpcaoMenu>
              </MenuMais>
            </div>
            <div className="flex flex-col items-start gap-1 px-2.5 py-2 min-[900px]:flex-row min-[900px]:flex-wrap min-[900px]:items-center min-[900px]:justify-between min-[900px]:gap-x-2 min-[900px]:px-3 min-[900px]:py-2.5">
              <span className="inline-flex min-h-6 max-w-full items-center rounded-xl bg-bronze-soft px-2.5 py-0.5 text-xs leading-tight font-bold text-bronze-strong">
                {foto.rotuloEtapa}
              </span>
              <span className="text-sm text-muted tabular-nums">{foto.data}</span>
            </div>
          </li>
        ))}
      </ul>

      <Ampliada dialogo={dialogo} fotos={fotos} indice={aberta} aoMudar={setAberta} />
    </>
  );
}

function Ampliada({
  dialogo,
  fotos,
  indice,
  aoMudar,
}: {
  dialogo: React.RefObject<HTMLDialogElement | null>;
  fotos: FotoNaTela[];
  indice: number | null;
  aoMudar: (indice: number) => void;
}) {
  const inicioGesto = useRef<{ x: number; y: number } | null>(null);
  const foto = indice === null ? null : fotos[indice];
  const { anterior, proxima } = indice === null ? { anterior: null, proxima: null } : vizinhas(indice, fotos.length);

  // Carrega antes a próxima e a anterior: a troca fica instantânea.
  useEffect(() => {
    for (const vizinha of [anterior, proxima]) {
      const src = vizinha === null ? null : fotos[vizinha]?.grande;
      if (src) new Image().src = src;
    }
  }, [anterior, proxima, fotos]);

  function teclas(evento: React.KeyboardEvent) {
    if (evento.key === "ArrowLeft" && anterior !== null) aoMudar(anterior);
    if (evento.key === "ArrowRight" && proxima !== null) aoMudar(proxima);
  }

  function inicioDoToque(evento: PointerEvent) {
    inicioGesto.current = { x: evento.clientX, y: evento.clientY };
  }
  function fimDoToque(evento: PointerEvent) {
    if (!inicioGesto.current) return;
    const direcao = direcaoDoGesto(evento.clientX - inicioGesto.current.x, evento.clientY - inicioGesto.current.y);
    inicioGesto.current = null;
    if (direcao === "anterior" && anterior !== null) aoMudar(anterior);
    if (direcao === "proxima" && proxima !== null) aoMudar(proxima);
  }

  const seta =
    "flex size-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-bronze disabled:opacity-30 min-[900px]:size-13 [&_svg]:size-5";

  return (
    <dialog
      ref={dialogo}
      aria-label="Foto ampliada"
      onKeyDown={teclas}
      onClose={() => (document.documentElement.style.overflow = "")}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none flex-col overscroll-contain bg-[#141414] p-0 text-white backdrop:bg-black/80 open:flex"
    >
      {foto && (
        <>
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 min-[900px]:px-5 min-[900px]:py-3.5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="inline-flex h-6 items-center rounded-full bg-bronze-soft/15 px-2.5 text-xs font-bold text-bronze-soft">
                {foto.rotuloEtapa}
              </span>
              <span className="tabular-nums">{foto.data}</span>
              <span className="text-white/70 tabular-nums" aria-live="polite">
                {indice! + 1} de {fotos.length}
              </span>
              {foto.capa && (
                <span className="flex items-center gap-1 text-[#e6c58f]">
                  <IconeEstrela className="size-3.5 fill-[#e6c58f]" />
                  Capa da obra
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={() => dialogo.current?.close()}
              aria-label="Fechar"
              className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-white/25 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-bronze"
            >
              <IconeFechar className="size-5" />
            </button>
          </div>

          <div
            className="flex min-h-0 flex-1 touch-pan-y items-center justify-center gap-5 min-[900px]:px-5"
            onPointerDown={inicioDoToque}
            onPointerUp={fimDoToque}
            onPointerCancel={() => (inicioGesto.current = null)}
          >
            <button type="button" aria-label="Foto anterior" disabled={anterior === null} onClick={() => anterior !== null && aoMudar(anterior)} className={`${seta} max-[899px]:hidden`}>
              <IconeChevronEsquerda />
            </button>
            {foto.grande ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={foto.id}
                src={foto.grande}
                alt={`Foto de ${foto.rotuloEtapa}, ${foto.data}`}
                width={foto.largura}
                height={foto.altura}
                draggable={false}
                className="h-auto max-h-full min-w-0 max-w-full object-contain select-none min-[900px]:max-w-[calc(100%-8rem)] min-[900px]:rounded-md"
              />
            ) : (
              <p className="text-white/70">Não foi possível abrir esta foto. Recarregue a página.</p>
            )}
            <button type="button" aria-label="Próxima foto" disabled={proxima === null} onClick={() => proxima !== null && aoMudar(proxima)} className={`${seta} max-[899px]:hidden`}>
              <IconeChevronDireita />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-3 pt-2 pb-4 text-sm text-white/75 min-[900px]:justify-center min-[900px]:pb-5">
            <button type="button" aria-label="Foto anterior" disabled={anterior === null} onClick={() => anterior !== null && aoMudar(anterior)} className={`${seta} min-[900px]:hidden`}>
              <IconeChevronEsquerda />
            </button>
            <p className="text-center">
              <span className="min-[900px]:hidden">Deslize para os lados para ver as outras</span>
              <span className="max-[899px]:hidden">← → para navegar · Esc para fechar</span>
            </p>
            <button type="button" aria-label="Próxima foto" disabled={proxima === null} onClick={() => proxima !== null && aoMudar(proxima)} className={`${seta} min-[900px]:hidden`}>
              <IconeChevronDireita />
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
