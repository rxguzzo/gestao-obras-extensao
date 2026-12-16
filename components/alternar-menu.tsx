"use client";

// Botão de recolher/expandir o menu lateral (desktop, 15/12/2026).
//
// Quem manda no tamanho do menu é o atributo data-menu="recolhido" no <html>
// (variante "recolhido:" do Tailwind, em app/globals.css). Um script no
// layout põe o atributo antes da primeira pintura, lendo o localStorage;
// este botão só troca o atributo e grava a escolha. O aria-expanded e o
// texto do botão LEEM o atributo (useSyncExternalStore + MutationObserver),
// para nunca ficarem diferentes do que está na tela.

import { useSyncExternalStore } from "react";
import { CHAVE_MENU_RECOLHIDO } from "@/lib/navegacao";
import { IconePainelLateral } from "./icones";

function observar(avisar: () => void) {
  const observador = new MutationObserver(avisar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-menu"] });
  return () => observador.disconnect();
}
const estaRecolhido = () => document.documentElement.dataset.menu === "recolhido";

export function AlternarMenu() {
  // No servidor (e na primeira pintura antes do React), "aberto".
  const recolhido = useSyncExternalStore(observar, estaRecolhido, () => false);

  function alternar() {
    const novo = !recolhido;
    if (novo) document.documentElement.dataset.menu = "recolhido";
    else delete document.documentElement.dataset.menu;
    // try/catch: o localStorage pode estar bloqueado (modo privado de alguns
    // navegadores, armazenamento cheio). Sem ele, o menu só não lembra a escolha.
    try {
      localStorage.setItem(CHAVE_MENU_RECOLHIDO, novo ? "1" : "0");
    } catch {}
  }

  const rotulo = recolhido ? "Expandir menu" : "Recolher menu";
  return (
    <button
      type="button"
      onClick={alternar}
      aria-expanded={!recolhido}
      aria-controls="menu-lateral"
      aria-label={rotulo}
      title={rotulo}
      className="flex size-9 shrink-0 items-center justify-center rounded-lg text-white/75 transition-colors duration-150 hover:bg-ink-soft hover:text-white focus-visible:outline-2 focus-visible:outline-bronze [&_svg]:size-5"
    >
      <IconePainelLateral />
    </button>
  );
}
