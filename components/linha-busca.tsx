import Link from "next/link";
import { LINK_TEXTO } from "@/components/link-texto";

// Busca ativa, só no celular (no desktop, o campo da barra do topo já mostra
// o texto): "Busca: “texto” · Limpar busca". Usada em /obras e /clientes.
// O texto vem da URL, mas o React escapa o conteúdo (não vira HTML).
export function LinhaBusca({ q, hrefLimpar, className = "" }: { q: string; hrefLimpar: string; className?: string }) {
  return (
    <p className={`flex min-w-0 items-center gap-1 text-sm min-[900px]:hidden ${className}`}>
      <span className="shrink-0 text-muted">Busca:</span>
      {/* Aspas coladas ao texto (sem o gap da linha); só o texto é cortado com "…". */}
      <span className="flex min-w-0 font-semibold">
        <span className="shrink-0">“</span>
        <span className="min-w-0 truncate">{q}</span>
        <span className="shrink-0">”</span>
      </span>
      <span className="shrink-0 px-1 text-muted" aria-hidden="true">
        ·
      </span>
      <Link
        href={hrefLimpar}
        className={`flex min-h-11 shrink-0 items-center underline ${LINK_TEXTO}`}
      >
        Limpar busca
      </Link>
    </p>
  );
}
