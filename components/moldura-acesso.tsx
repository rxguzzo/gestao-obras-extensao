import type { ReactNode } from "react";
import { IconeCheck } from "@/components/icones";

// Moldura das telas de acesso (login, esqueci a senha, definir senha), do
// DESIGN.md ("Tela de login"): duas colunas a partir de 900px (painel da
// marca à esquerda, card à direita); no celular, uma coluna só com o logo.
// "min-[900px]:" é a forma do Tailwind de dizer "a partir de 900px de largura".

const BENEFICIOS = [
  "Nenhuma compra esquecida",
  "O que fazer hoje em um só lugar",
  "Obras atrasadas em destaque",
];

export function MolduraAcesso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 min-[900px]:grid min-[900px]:grid-cols-2">
      {/* Painel da marca: só aparece no desktop. */}
      <aside className="relative hidden items-center justify-center overflow-hidden bg-ink p-12 min-[900px]:flex">
        <div className="relative max-w-sm rounded-xl border border-white/15 bg-ink/70 p-8 text-white">
          <p className="text-[28px] leading-tight font-bold">Gestão de Obras</p>
          {/* Linha fina bronze. */}
          <div className="mt-6 h-0.5 w-12 bg-bronze" aria-hidden="true" />
          <p className="mt-6 text-xl font-semibold">Gestão de obras sem esquecer nenhuma data.</p>
          <ul className="mt-6 flex flex-col gap-3">
            {BENEFICIOS.map((beneficio) => (
              <li key={beneficio} className="flex items-center gap-3 text-base">
                <IconeCheck className="size-5 shrink-0 text-bronze" />
                {beneficio}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-bg px-4 py-12">
        {/* Nome do sistema: só no celular (no desktop ele já está no painel). */}
        <p className="text-[28px] leading-tight font-bold text-ink min-[900px]:hidden">Gestão de Obras</p>

        <div className="w-full max-w-[400px] rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h1 className="text-[28px] font-semibold">{titulo}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}
