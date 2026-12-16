"use client";

// Gaveta "Editar dados da obra" (Tarefa 6b; DESIGN.md, "Ficha da obra").
//
// Usa o <dialog> nativo aberto com showModal(). Com isso o navegador já faz
// o que um dialog acessível precisa, sem biblioteca:
// - prende o foco dentro da gaveta (o resto da página fica "inerte");
// - fecha com Esc;
// - devolve o foco ao botão que abriu, ao fechar;
// - anuncia como "diálogo" para o leitor de tela (com o título, por
//   aria-labelledby).
//
// Há dois botões que abrem a mesma gaveta (o "Editar dados" do cabeçalho
// e o "Editar" do card Dados da obra). Por isso a gaveta tem um id fixo e
// os botões a encontram por ele.

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { Botao } from "@/components/botao";
import { LINK_TEXTO } from "@/components/link-texto";

const ID_GAVETA = "gaveta-obra";
const ID_TITULO = "titulo-gaveta-obra";

const gaveta = () => document.getElementById(ID_GAVETA) as HTMLDialogElement | null;

export function Gaveta({ subtitulo, children }: { subtitulo: string; children: ReactNode }) {
  const dialogo = useRef<HTMLDialogElement>(null);

  return (
    <dialog
      ref={dialogo}
      id={ID_GAVETA}
      aria-labelledby={ID_TITULO}
      // Clique no fundo escurecido (fora da gaveta) também fecha: nesse caso
      // o alvo do clique é o próprio <dialog>, e não algo dentro dele.
      onClick={(evento) => {
        if (evento.target === dialogo.current) dialogo.current?.close();
      }}
      // open:flex: só vira flex quando está aberta (fechada, o navegador a esconde).
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[560px] flex-col bg-surface p-0 text-ink shadow-xl backdrop:bg-ink/50 open:flex"
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
        <div className="min-w-0">
          <h2 id={ID_TITULO} className="text-xl font-semibold">
            Editar dados da obra
          </h2>
          <p className="mt-1 text-sm break-words text-muted">{subtitulo}</p>
        </div>
        <button
          type="button"
          onClick={() => dialogo.current?.close()}
          aria-label="Fechar"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-bg focus-visible:outline-2 focus-visible:outline-bronze"
        >
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      {/* Só o conteúdo rola; o título fica parado no topo. */}
      {/* pb com a área do gesto do iPhone (viewport-fit=cover, ver app/layout.tsx). */}
      <div className="flex-1 overflow-y-auto px-6 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
      {/* useSearchParams() é dado da URL: precisa de <Suspense>. */}
      <Suspense fallback={null}>
        <FecharDepoisDeSalvar />
      </Suspense>
    </dialog>
  );
}

// Depois de "Salvar" (ou "Alterar etapa"), a action volta para a ficha com
// ?salvo=1 (ou ?etapa=1). A página é atualizada, mas a gaveta é a mesma e
// continuaria aberta por cima: aqui ela fecha ao ver o parâmetro. Se o
// servidor devolver um erro, a URL não muda e a gaveta fica aberta com a
// mensagem.
function FecharDepoisDeSalvar() {
  const parametros = useSearchParams();
  const salvou = parametros.get("salvo") === "1" || parametros.get("etapa") === "1";
  useEffect(() => {
    if (salvou) gaveta()?.close();
  }, [salvou, parametros]);
  return null;
}

// "Editar dados" (cabeçalho) e "Editar" (card Dados da obra).
//
// Ao abrir, tira da URL o ?salvo=1 / ?etapa=1 de um salvamento anterior
// (a faixa verde já não vale): assim o próximo "Salvar" volta a colocar o
// parâmetro, e a gaveta percebe a mudança e fecha.
export function BotaoEditar({ variante }: { variante: "botao" | "link" }) {
  const router = useRouter();
  const caminho = usePathname();

  function abrir() {
    if (window.location.search) router.replace(caminho, { scroll: false });
    gaveta()?.showModal();
  }

  if (variante === "link") {
    return (
      <button
        type="button"
        onClick={abrir}
        className={`flex min-h-11 items-center text-sm ${LINK_TEXTO}`}
      >
        Editar<span className="sr-only"> dados da obra</span>
      </button>
    );
  }
  return (
    <Botao
      // Fica direto sobre o fundo da página (cabeçalho da ficha).
      variante="secundarioNoFundo"
      onClick={abrir}
      icone={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 20h4L19 9l-4-4L4 16Z" />
        </svg>
      }
    >
      Editar dados
    </Botao>
  );
}

// "Cancelar" no rodapé do formulário da gaveta: só fecha (um rascunho não
// salvo continua lá se a pessoa abrir de novo, até recarregar a página).
export function BotaoCancelar() {
  return (
    <Botao variante="secundario" onClick={() => gaveta()?.close()} className="w-full sm:w-auto">
      Cancelar
    </Botao>
  );
}
