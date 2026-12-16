import Link from "next/link";
import type { ReactNode } from "react";
import { IconeCamera, IconeCarrinho, IconeFinanceiro, IconeObras } from "@/components/icones";
import { ABAS, hrefDaAba, ROTULO_ABA, ROTULO_CURTO_ABA, type Aba } from "@/lib/obras/abas";

// Abas da ficha da obra (Dados da obra, Compras, Financeiro e Fotos). São LINKS
// (?aba=...), não abas de JavaScript: cada uma é uma URL própria, que
// funciona no F5, no voltar/avançar do navegador e nos links de outras
// telas. Por isso aria-current="page" em vez de role="tab".
// O mesmo estilo no desktop e no celular: ícone + texto e sublinhado bronze
// na aba ativa. No celular, a linha rola para os lados se não couber (sem
// quebrar o texto), e cada aba tem no mínimo 44px de altura para o toque.

const ICONES: Record<Aba, ReactNode> = {
  dados: <IconeObras />,
  compras: <IconeCarrinho />,
  financeiro: <IconeFinanceiro />,
  fotos: <IconeCamera />,
};

export function AbasFicha({ obraId, ativa }: { obraId: string; ativa: Aba }) {
  return (
    <nav
      aria-label="Seções da obra"
      className="-mx-4 mb-6 overflow-x-auto px-2 shadow-[inset_0_-1px_0_var(--color-line)] min-[900px]:mx-0 min-[900px]:overflow-visible min-[900px]:px-0"
    >
      <ul className="flex w-max min-[900px]:w-auto min-[900px]:gap-1">
        {ABAS.map((aba) => {
          const atual = aba === ativa;
          return (
            <li key={aba}>
              <Link
                href={hrefDaAba(obraId, aba)}
                aria-current={atual ? "page" : undefined}
                className={`flex min-h-11 items-center gap-1.5 border-b-2 px-2 text-sm font-semibold whitespace-nowrap transition-colors duration-150 [&_svg]:size-[18px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze min-[900px]:gap-2 min-[900px]:px-5 min-[900px]:text-base min-[900px]:[&_svg]:size-5 ${
                  atual
                    ? "border-bronze text-ink"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {ICONES[aba]}
                {/* No celular, "Dados" (as 4 abas cabem em 390px); no
                    desktop, "Dados da obra". O leitor de tela ouve um só. */}
                {ROTULO_CURTO_ABA[aba] === ROTULO_ABA[aba] ? (
                  ROTULO_ABA[aba]
                ) : (
                  <>
                    <span className="min-[900px]:hidden">{ROTULO_CURTO_ABA[aba]}</span>
                    <span className="max-[899px]:hidden">{ROTULO_ABA[aba]}</span>
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
