"use client";

// Barra de abas do celular (< 900px; 15/12/2026): fixa embaixo, com Início,
// Obras, Agenda, Financeiro e "Mais". O "Mais" abre um painel de baixo
// (<dialog> nativo com showModal: prende o foco, fecha com Esc e anuncia
// como diálogo) com Indicadores (Em breve), Clientes, Materiais e Exportar
// dados. Tocar fora do painel também fecha, e o foco volta para o "Mais".
//
// A barra fica embaixo das gavetas e dos diálogos (que abrem na camada de
// cima do navegador), então o "Salvar" de uma gaveta nunca fica escondido.
// O conteúdo da página tem um respiro embaixo do tamanho da barra (layout).

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { abaAtiva, ABAS_CELULAR, ITENS_MAIS } from "@/lib/navegacao";
import {
  IconeAgenda,
  IconeBaixar,
  IconeCadeado,
  IconeClientes,
  IconeFechar,
  IconeFinanceiro,
  IconeIndicadores,
  IconeInicio,
  IconeMaisOpcoes,
  IconeMateriais,
  IconeObras,
} from "./icones";
import { LinkNavegacao } from "./link-navegacao";

const ICONES: Record<string, ReactNode> = {
  "/": <IconeInicio />,
  "/obras": <IconeObras />,
  "/agenda": <IconeAgenda />,
  "/financeiro": <IconeFinanceiro />,
  "/clientes": <IconeClientes />,
  "/materiais": <IconeMateriais />,
  "/exportar": <IconeBaixar />,
};

// Cada aba: ícone em cima, nome embaixo, 56px de altura (acima dos 44px
// mínimos). Ativa: pílula bronze-strong com texto branco (contraste 6,9:1;
// o bronze claro não passa no AA como texto pequeno sobre o ink).
const ABA =
  "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold " +
  "transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze " +
  "[&_svg]:size-[22px] [&_svg]:shrink-0";
const ATIVA = "bg-bronze-strong text-white";
const INATIVA = "text-white/75 hover:text-white";

// usePathname() é dado da URL: com o Cache Components, precisa de um
// <Suspense> (ver link-navegacao.tsx). O fallback é a mesma barra sem a aba
// acesa, trocada logo em seguida.
export function BarraAbas() {
  return (
    <Suspense fallback={<Barra caminho={null} />}>
      <BarraComCaminho />
    </Suspense>
  );
}

function BarraComCaminho() {
  return <Barra caminho={usePathname()} />;
}

function Barra({ caminho }: { caminho: string | null }) {
  const ativa = caminho === null ? null : abaAtiva(caminho);
  const dialogo = useRef<HTMLDialogElement>(null);
  const botaoMais = useRef<HTMLButtonElement>(null);

  // Fecha o painel ao navegar (a barra fica no layout, que não é recriado).
  useEffect(() => {
    dialogo.current?.close();
  }, [caminho]);

  return (
    <>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-ink px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] min-[900px]:hidden"
      >
        <ul className="grid grid-cols-5 gap-1">
          {ABAS_CELULAR.map((aba) => (
            <li key={aba.href}>
              <Link
                href={aba.href}
                aria-current={ativa === aba.href ? "page" : undefined}
                className={`${ABA} ${ativa === aba.href ? ATIVA : INATIVA}`}
              >
                {ICONES[aba.href]}
                {aba.rotulo}
              </Link>
            </li>
          ))}
          <li>
            <button
              ref={botaoMais}
              type="button"
              aria-haspopup="dialog"
              onClick={() => dialogo.current?.showModal()}
              className={`${ABA} w-full ${ativa === "mais" ? ATIVA : INATIVA}`}
            >
              <IconeMaisOpcoes />
              Mais
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        ref={dialogo}
        aria-labelledby="titulo-mais"
        // Tocar no fundo escurecido fecha: o alvo do clique é o próprio <dialog>.
        onClick={(evento) => {
          if (evento.target === dialogo.current) dialogo.current?.close();
        }}
        // O foco volta para o "Mais" (o navegador costuma fazer isso; aqui
        // fica garantido também quando o fechamento vem de uma navegação).
        onClose={() => botaoMais.current?.focus()}
        className="fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none overscroll-contain rounded-t-2xl bg-surface p-0 pb-[env(safe-area-inset-bottom)] text-ink shadow-xl backdrop:bg-ink/50 min-[900px]:hidden"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-2">
          <h2 id="titulo-mais" className="text-base font-semibold">
            Mais
          </h2>
          <button
            type="button"
            onClick={() => dialogo.current?.close()}
            aria-label="Fechar"
            className="flex size-11 items-center justify-center rounded-lg text-ink hover:bg-bg focus-visible:outline-2 focus-visible:outline-bronze"
          >
            <IconeFechar className="size-5" />
          </button>
        </div>
        <ul className="flex flex-col px-2 py-2">
          {ITENS_MAIS.map((item) => (
            <li key={item.rotulo}>
              {item.tipo === "secao" ? (
                <LinkNavegacao href={item.href} variante="vertical" icone={ICONES[item.href]}>
                  {item.rotulo}
                </LinkNavegacao>
              ) : (
                <span
                  role="link"
                  aria-disabled="true"
                  className="flex min-h-11 cursor-not-allowed items-center gap-3 border-l-2 border-transparent px-3 text-muted [&_svg]:size-5 [&_svg]:shrink-0"
                >
                  <IconeIndicadores />
                  <span className="flex-1">{item.rotulo}</span>
                  <span className="flex items-center gap-1 text-xs">
                    <IconeCadeado className="size-3" />
                    Em breve
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
