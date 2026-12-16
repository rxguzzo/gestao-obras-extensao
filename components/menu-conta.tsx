"use client";

// Conta (15/12/2026): o círculo com as iniciais, no topo do desktop e no
// cabeçalho do celular. Abre um menu com o nome, o e-mail e o "Sair".
//
// Usa o atributo popover do HTML (sem biblioteca): o navegador abre e fecha
// pelo botão (popovertarget), fecha com Esc e com um clique fora, marca o
// aria-expanded do botão e devolve o foco ao botão ao fechar com Esc. O
// painel fica logo depois do botão no HTML, então o Tab entra nele.
// O único JavaScript é para POSICIONAR o painel embaixo do botão (o
// popover abre na "camada de cima", fora do fluxo da página).

import { useEffect, useId, useRef, type CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { sair } from "@/app/(sistema)/acoes-sessao";
import { Botao } from "./botao";
import { IconeSair } from "./icones";

type Props = { nome: string | null; email: string; iniciais: string; escuro?: boolean };

export function MenuConta({ nome, email, iniciais, escuro = false }: Props) {
  const id = useId();
  const painel = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const caminho = usePathname();

  // Fecha ao navegar (o topo fica no layout, que não é recriado).
  useEffect(() => {
    if (painel.current?.matches(":popover-open")) painel.current.hidePopover();
  }, [caminho]);

  // Antes de abrir, alinha o painel à direita do botão, logo abaixo dele.
  function posicionar(evento: { newState?: string }) {
    if (evento.newState !== "open" || !botao.current || !painel.current) return;
    const caixa = botao.current.getBoundingClientRect();
    painel.current.style.top = `${caixa.bottom + 8}px`;
    painel.current.style.right = `${Math.max(8, window.innerWidth - caixa.right)}px`;
  }

  return (
    <>
      <button
        ref={botao}
        type="button"
        popoverTarget={id}
        aria-label={`Conta de ${nome ?? email}`}
        title={nome ?? email}
        // 44px de área de toque; o círculo visível tem 36px.
        className="group flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-bronze"
      >
        <span
          aria-hidden="true"
          className={`flex size-9 items-center justify-center rounded-full bg-bronze-strong text-sm font-bold text-white transition-shadow duration-150 group-hover:ring-4 group-hover:ring-bronze/30 ${
            escuro ? "ring-2 ring-white/20" : ""
          }`}
        >
          {iniciais}
        </span>
      </button>
      <div
        ref={painel}
        id={id}
        popover="auto"
        onBeforeToggle={(evento) => posicionar(evento.nativeEvent as unknown as { newState?: string })}
        // inset-auto + m-0: tira o centro padrão do popover; o top/right vêm de posicionar().
        style={{ inset: "auto" } as CSSProperties}
        className="fixed m-0 w-72 max-w-[calc(100vw-16px)] rounded-xl border border-line bg-surface p-4 text-ink shadow-lg"
      >
        {nome && <p className="truncate font-semibold">{nome}</p>}
        <p className="truncate text-sm text-muted">{email}</p>
        {/* Um <form> com a server action: o "Sair" funciona até sem JavaScript. */}
        <form action={sair} className="mt-3 border-t border-line pt-3">
          <Botao type="submit" variante="secundario" icone={<IconeSair />} className="w-full">
            Sair
          </Botao>
        </form>
      </div>
    </>
  );
}
