import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

// Botão único do sistema (DESIGN.md, "Botões"; padrão aprovado em 09/12/2026,
// docs/mockups/ficha). Quatro variantes, mesmas medidas:
// - primário: fundo ink (grafite), texto branco;
// - secundário: fundo bege claro (bronze-soft), SEM borda, texto ink. Para
//   botões sobre superfície branca (cards, gaveta, menus);
// - secundarioNoFundo: o secundário quando o botão fica direto sobre o fundo
//   da página (bg), como o "Editar dados" do cabeçalho da ficha. O bege sobre
//   o bg tem contraste de 1,09:1 (a forma some); aqui fica branco com a borda
//   line, e o hover é o mesmo do secundário. O texto passa no AA nos dois
//   (ink sobre bege: 12,7:1).
// (O "escuro" do rodapé do menu lateral saiu em 15/12/2026, com o "Sair",
// que foi para o menu da conta.)
// Ações extras não viram botões soltos: ficam no menu ⋯ (components/menu-mais.tsx).
// Altura 44px (alvo de toque no celular), padding 0 16px, raio 8px,
// fonte 14px/600 e ícone opcional de 16px antes do texto.
//
// <Botao> é um <button> (enviar formulário, ação); <LinkBotao> é um link
// com cara de botão (navegar para outra página). Visual idêntico, mas a
// diferença importa para o leitor de tela e para o teclado.

type Variante = "primario" | "secundario" | "secundarioNoFundo";

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold " +
  "transition-colors duration-150 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze " +
  "disabled:cursor-not-allowed disabled:opacity-70 " +
  // Qualquer SVG dentro do botão (o ícone) fica com 16px.
  "[&_svg]:size-4 [&_svg]:shrink-0";

const VARIANTES: Record<Variante, string> = {
  // Celular (< 900px; 15/12/2026): sem botão preto, "cara de app": o
  // primário é bronze-strong (texto branco, 6,9:1). No desktop, ink.
  primario: "h-11 bg-bronze-strong text-white hover:bg-bronze-strong/90 min-[900px]:bg-ink min-[900px]:hover:bg-ink/90",
  secundario: "h-11 bg-bronze-soft text-ink hover:bg-bronze-soft-escuro",
  secundarioNoFundo: "h-11 border border-line bg-surface text-ink hover:bg-bronze-soft-escuro",
};

export function classeBotao(variante: Variante, extra = "") {
  return `${BASE} ${VARIANTES[variante]} ${extra}`;
}

type PropsComuns = { variante?: Variante; icone?: ReactNode; className?: string; children: ReactNode };

export function Botao({
  variante = "primario",
  icone,
  className,
  children,
  type = "button",
  ...resto
}: PropsComuns & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    // type="button" por padrão: um <button> dentro de <form> sem type envia
    // o formulário, o que surpreende. Para enviar, passe type="submit".
    <button type={type} className={classeBotao(variante, className)} {...resto}>
      {icone}
      {children}
    </button>
  );
}

export function LinkBotao({ href, variante = "primario", icone, className, children }: PropsComuns & { href: string }) {
  return (
    <Link href={href} className={classeBotao(variante, className)}>
      {icone}
      {children}
    </Link>
  );
}
