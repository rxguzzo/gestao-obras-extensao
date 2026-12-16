"use client";

// Link do menu principal que sabe se é a página atual. Precisa ser
// componente de cliente porque usa usePathname() (o endereço atual),
// que muda a cada navegação sem recarregar o menu.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ehDaSecao } from "@/lib/navegacao";

type Props = {
  href: string;
  children: ReactNode;
  // "lateral": menu escuro do desktop (fundo ink-soft + linha bronze à esquerda no ativo).
  // "vertical": menu do celular, sobre fundo claro (linha bronze à esquerda no ativo).
  variante: "lateral" | "vertical";
  icone?: ReactNode;
  // Algo à direita do texto (ex.: a contagem de obras em andamento).
  extra?: ReactNode;
  // Nome no title (dica ao passar o mouse): no menu lateral recolhido só o
  // ícone aparece.
  titulo?: string;
};

// Por que o <Suspense>? Com o Cache Components, o endereço é "dado da URL":
// em rotas como /obras/[id]/editar ele só existe na requisição, e ler
// usePathname() fora de um <Suspense> quebra o build. O fallback é o mesmo
// link sem a marcação de ativo, que aparece logo em seguida.
export function LinkNavegacao(props: Props) {
  return (
    <Suspense fallback={<LinkVisual {...props} ativo={false} />}>
      <LinkComEstado {...props} />
    </Suspense>
  );
}

function LinkComEstado(props: Props) {
  const ativo = ehDaSecao(usePathname(), props.href);
  return <LinkVisual {...props} ativo={ativo} />;
}

// Altura: 36px no menu lateral (desktop, mouse; a área de clique continua bem
// acima dos 24px mínimos) para o menu caber sem rolar num notebook de 768px
// com zoom de 125% (~614px úteis); 44px no painel "Mais" do celular (alvo de toque).
const ESTILO = {
  lateral: {
    // Recolhido (data-menu="recolhido" no <html>): só o ícone, centralizado.
    base: "min-h-9 rounded-lg px-3 text-sm recolhido:justify-center recolhido:px-0",
    ativo: "bg-ink-soft font-semibold text-white border-bronze",
    inativo: "text-white/75 hover:bg-ink-soft hover:text-white border-transparent",
  },
  vertical: {
    base: "min-h-11 px-3",
    ativo: "font-semibold text-ink border-bronze",
    inativo: "text-muted hover:text-ink border-transparent",
  },
} as const;

function LinkVisual({ href, children, variante, icone, extra, titulo, ativo }: Props & { ativo: boolean }) {
  const estilo = ESTILO[variante];
  const lateral = variante === "lateral";
  return (
    // aria-current="page": o leitor de tela anuncia "página atual".
    <Link
      href={href}
      aria-current={ativo ? "page" : undefined}
      title={titulo}
      className={`flex items-center gap-3 border-l-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-bronze [&_svg]:size-5 [&_svg]:shrink-0 ${estilo.base} ${ativo ? estilo.ativo : estilo.inativo}`}
    >
      {icone}
      {/* Recolhido: o nome sai da tela mas continua para o leitor de tela
          (sr-only), junto com a contagem ("Obras, 7 em andamento"). Um
          aria-label com só o nome apagaria a contagem. */}
      <span className={`flex-1 ${lateral ? "recolhido:sr-only" : ""}`}>{children}</span>
      {extra && <span className={lateral ? "recolhido:sr-only" : ""}>{extra}</span>}
    </Link>
  );
}
