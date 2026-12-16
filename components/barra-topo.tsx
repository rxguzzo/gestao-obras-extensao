"use client";

// Barra branca do topo (desktop, Tarefa 6a; 15/12/2026): o caminho
// ("Gestão de Obras / Obras") à esquerda; à direita, nas páginas de lista, o campo de
// busca e o botão de criar da seção, e em todas o sino ("Em breve") e a conta. Componente de cliente porque depende do endereço atual
// (usePathname) e do ?q= (useSearchParams), que mudam sem recarregar o layout.

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { acoesDoCabecalho, estadoDaBusca, secaoAtual } from "@/lib/navegacao";
import { LinkBotao } from "./botao";
import { CampoBusca } from "./campo-busca";
import { IconeMais, IconeSino } from "./icones";

// conta: o círculo da conta (MenuConta), montado no layout (precisa da sessão).
export function BarraTopo({ conta }: { conta: ReactNode }) {
  return (
    <div className="hidden min-h-16 items-center justify-between gap-4 border-b border-line bg-surface px-6 py-2 min-[900px]:flex">
      {/* usePathname() e useSearchParams() são dados da URL: precisa de <Suspense> (ver link-navegacao.tsx). */}
      <Suspense fallback={<span className="text-sm text-muted">Gestão de Obras</span>}>
        <Caminho />
      </Suspense>
      <div className="flex items-center gap-3">
        <Suspense fallback={null}>
          <AcoesDaBarra />
        </Suspense>
        <SinoEmBreve />
        {conta}
      </div>
    </div>
  );
}

// Notificações ainda não existem: o sino aparece cinza, sem bolinha e sem
// clique. role="img" + aria-label dizem "em breve" ao leitor de tela; o
// title, ao passar o mouse.
function SinoEmBreve() {
  return (
    <span
      role="img"
      aria-label="Notificações (em breve)"
      title="Notificações: em breve"
      className="flex size-11 cursor-not-allowed items-center justify-center text-muted/60"
    >
      <IconeSino className="size-5" />
    </span>
  );
}

// Só a seção (decisão da 6a): as subpáginas (Nova obra, Editar) não entram.
function Caminho() {
  const secao = secaoAtual(usePathname());
  return (
    <nav aria-label="Caminho">
      <ol className="flex items-center gap-1.5 text-sm text-muted">
        <li>Gestão de Obras</li>
        {secao && (
          <>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-semibold text-ink">
              {secao.rotulo}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}

// À direita do caminho, as mesmas ações do cabeçalho do celular
// (acoesDoCabecalho): o campo de busca (estadoDaBusca: obras no Início e em
// /obras, clientes em /clientes; preenchido com o ?q= na página do alvo) e,
// à direita dele, o botão de criar da seção (Início e /obras: "Nova obra";
// /clientes: "Novo cliente"; /materiais: "Novo material", sozinho, porque
// lá não há busca). Nas outras páginas, a barra fica só com o caminho.
function AcoesDaBarra() {
  const caminho = usePathname();
  const parametros = useSearchParams();
  const { criar } = acoesDoCabecalho(caminho);
  const busca = estadoDaBusca(caminho, { q: parametros.get("q"), situacao: parametros.get("situacao") });
  if (!busca && !criar) return null;
  return (
    <div className="flex items-center gap-3">
      {busca && (
        // ~320px; logo acima de 900px, até 30% da largura, para caber ao lado do caminho.
        <CampoBusca alvo={busca.alvo} id="busca-topo" q={busca.q} situacao={busca.situacao} className="w-[min(320px,30vw)]" />
      )}
      {criar && (
        <LinkBotao href={criar.href} icone={<IconeMais />} className="shrink-0">
          {criar.rotulo}
        </LinkBotao>
      )}
    </div>
  );
}
