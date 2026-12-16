import Link from "next/link";
import { IconeSetaEsquerda } from "@/components/icones";
import { formatarData } from "@/lib/obras/datas";
import { LINK_TEXTO } from "@/components/link-texto";

// Peças visuais usadas em /obras/nova e /obras/[id]/editar (DESIGN.md, "Obras").

// Topo da página. Celular (< 900px): faixa ink com texto branco.
// Desktop: título simples sobre o fundo. As duas versões estão no HTML.
export function TopoObra({ titulo, subtitulo }: { titulo: string; subtitulo?: string }) {
  return (
    <>
      <div className="relative -mx-4 -mt-8 mb-6 overflow-hidden bg-ink min-[900px]:hidden">
        <div className="relative px-4 py-6 text-white">
          <Link
            href="/obras"
            className="inline-flex h-11 items-center gap-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-bronze"
          >
            <IconeSetaEsquerda className="size-4" />
            Obras
          </Link>
          <h1 className="text-2xl font-bold break-words">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-sm break-words text-white/85">{subtitulo}</p>}
        </div>
      </div>

      <div className="mb-6 hidden min-[900px]:block">
        <Link
          href="/obras"
          className={`inline-flex h-11 items-center gap-2 text-sm ${LINK_TEXTO}`}
        >
          <IconeSetaEsquerda className="size-4" />
          Voltar para obras
        </Link>
        <h1 className="mt-1 text-[28px] font-bold break-words">{titulo}</h1>
        {subtitulo && <p className="mt-1 break-words text-muted">{subtitulo}</p>}
      </div>
    </>
  );
}

// Coluna lateral (só desktop): na edição, a data de cadastro.
export function LateralObra({ cadastradaEm }: { cadastradaEm?: string }) {
  return (
    <aside className="hidden flex-[1_1_300px] flex-col gap-4 min-[900px]:flex">
      {cadastradaEm && (
        <dl className="flex items-center justify-between rounded-xl border border-line bg-surface px-4 py-4 text-sm">
          <dt className="text-muted">Cadastrada em</dt>
          <dd className="font-semibold tabular-nums">{formatarData(cadastradaEm)}</dd>
        </dl>
      )}
    </aside>
  );
}
