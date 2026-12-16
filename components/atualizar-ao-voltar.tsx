"use client";

// Ao voltar para a aba ou para o app, atualiza os dados da página atual
// (router.refresh), no máximo uma vez a cada 30 s e nunca com um formulário
// alterado e não salvo. A regra está em lib/atualizacao.ts.
//
// router.refresh() pede ao servidor os componentes da página de novo (com
// os dados atuais do banco) e troca só o que mudou: a rolagem e o que está
// aberto na tela continuam onde estavam. Não desenha nada.

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { deveAtualizar } from "@/lib/atualizacao";

export function AtualizarAoVoltar() {
  const router = useRouter();
  // Quando a página abriu conta como a "última atualização": quem acabou de
  // carregar não precisa recarregar ao trocar de aba logo em seguida.
  const ultima = useRef(0);

  useEffect(() => {
    ultima.current = Date.now();
    function aoVoltar() {
      const agora = Date.now();
      const atualizar = deveAtualizar({
        agora,
        ultima: ultima.current,
        visivel: document.visibilityState === "visible",
        alteracaoNaoSalva: temAlteracaoNaoSalva(),
      });
      if (!atualizar) return;
      ultima.current = agora;
      router.refresh();
    }
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
  }, [router]);

  return null;
}

// Algum campo VISÍVEL está diferente do valor com que a página abriu?
// (defaultValue / defaultChecked / defaultSelected guardam o valor inicial.)
//
// Ficam de fora, para não travar a atualização para sempre:
// - a busca (form role="search"): o campo fica no layout e continuaria
//   "alterado" em todas as páginas; perder um texto de busca não custa nada;
// - os campos invisíveis (getClientRects vazio = sem caixa na tela): as
//   páginas que o Next.js guarda escondidas (<Activity>), a gaveta fechada
//   e os menus ⋯ fechados. Um "Novo cliente" abandonado noutra página não
//   pode impedir a atualização desta.
function temAlteracaoNaoSalva(): boolean {
  for (const campo of document.querySelectorAll("input, textarea, select")) {
    if (campo.closest('form[role="search"]') || campo.getClientRects().length === 0) continue;
    if (campo instanceof HTMLSelectElement) {
      if ([...campo.options].some((opcao) => opcao.selected !== opcao.defaultSelected)) return true;
    } else if (campo instanceof HTMLInputElement) {
      if (campo.type === "checkbox" || campo.type === "radio") {
        if (campo.checked !== campo.defaultChecked) return true;
      } else if (campo.type !== "hidden" && campo.value !== campo.defaultValue) {
        return true;
      }
    } else if (campo instanceof HTMLTextAreaElement && campo.value !== campo.defaultValue) {
      return true;
    }
  }
  return false;
}
