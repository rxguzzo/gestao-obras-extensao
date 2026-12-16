"use client";

// Ícones do cabeçalho escuro no celular (< 900px), à esquerda da conta:
// 🔍 (busca de obras ou de clientes) e ＋ (criar), conforme a seção
// (acoesDoCabecalho e estadoDaBusca, em lib/navegacao.ts). No desktop, a
// busca fica na barra do topo, o botão de criar fica na página, e este
// cabeçalho nem aparece.
//
// Componente de cliente porque depende do endereço atual (usePathname) e do
// ?q= da busca (useSearchParams), que mudam sem o layout ser recriado. Quem
// usa coloca dentro de <Suspense> (ver o layout): com o Cache Components,
// ler esses dados fora de um <Suspense> quebra o build.

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { acoesDoCabecalho, BUSCAS, estadoDaBusca, GRUPO_CABECALHO, type AlvoBusca } from "@/lib/navegacao";
import { CampoBusca } from "./campo-busca";
import { IconeBusca, IconeMais } from "./icones";

// Cara de app (15/12/2026): círculo de 44px, sem borda, fundo branco a 10%
// (legível sobre a foto do cabeçalho), foco bronze.
const ICONE =
  "flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 " +
  "hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-bronze";

export function AcoesCelular() {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const acoes = acoesDoCabecalho(caminho);
  // O alvo da busca e, só na página do próprio alvo, o texto já buscado
  // (em /obras, também o filtro de situação, que vai junto).
  const busca = estadoDaBusca(caminho, { q: parametros.get("q"), situacao: parametros.get("situacao") });

  return (
    <>
      {busca && (
        <BuscaCelular
          alvo={busca.alvo}
          q={busca.q}
          situacao={busca.situacao}
          // Muda a cada navegação (inclusive de uma busca para outra).
          endereco={`${caminho}?${parametros.toString()}`}
        />
      )}
      {acoes.criar && (
        // ＋ é um link (navega para o formulário), não um botão.
        <Link href={acoes.criar.href} aria-label={acoes.criar.rotulo} className={ICONE}>
          <IconeMais className="size-5" />
        </Link>
      )}
    </>
  );
}

function BuscaCelular({
  alvo,
  q,
  situacao,
  endereco,
}: {
  alvo: AlvoBusca;
  q: string;
  situacao: string | null;
  endereco: string;
}) {
  const painel = useRef<HTMLDetailsElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  // Fechar ao navegar: o cabeçalho fica no layout,
  // que não é recriado quando a página muda. Depois de buscar, o painel
  // continuaria aberto por cima do resultado.
  useEffect(() => {
    if (painel.current) painel.current.open = false;
  }, [endereco]);

  return (
    // "Abrir um fecha o outro", sem JavaScript: este <details> e o filtro de
    // /obras (filtro-celular.tsx) têm o MESMO atributo name. O navegador
    // trata <details> com o mesmo name como um grupo e deixa no máximo um
    // aberto por vez (como botões de rádio): abrir a busca fecha o filtro, e
    // abrir o filtro fecha a busca. (O ☰ saiu em 15/12/2026: o menu do
    // celular agora é a barra de abas.) Navegadores sem suporte ao atributo name (ex.: Safari
    // anterior ao 17.2) só deixam os dois abrirem ao mesmo tempo; nada
    // quebra, por isso não há JavaScript para isso.
    <details
      ref={painel}
      name={GRUPO_CABECALHO}
      // Quando a pessoa ABRE a busca, o foco vai para o campo. Não usamos
      // autoFocus: ele valeria também ao carregar a página e abriria o
      // teclado do celular sozinho.
      onToggle={(evento) => {
        if (evento.currentTarget.open) campo.current?.focus();
      }}
    >
      {/* list-none + [&::-webkit-details-marker]:hidden escondem o triângulo padrão do <summary>. */}
      <summary aria-label={BUSCAS[alvo].rotulo} className={`${ICONE} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <IconeBusca className="size-5" />
      </summary>
      {/* Logo abaixo do cabeçalho (que é "relative"), na largura toda. */}
      <div className="absolute inset-x-0 top-full z-10 border-b border-line bg-surface px-4 py-3 shadow-sm">
        {/* O mesmo campo da barra do topo do desktop (components/campo-busca.tsx). */}
        <CampoBusca alvo={alvo} id="busca-celular" q={q} situacao={situacao} campoRef={campo} />
      </div>
    </details>
  );
}
