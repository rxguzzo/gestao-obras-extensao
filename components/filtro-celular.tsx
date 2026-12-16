"use client";

// Filtro por situação de /obras no celular (< 900px). No desktop, as 5
// pílulas continuam; no celular, elas ocupavam 3 linhas, e viram UM
// controle: o <summary> mostra o filtro ativo e a contagem ("Em andamento ·
// 7") e, ao abrir, aparece a lista dos 5 filtros.
//
// Não calcula nada: a página (obras/page.tsx) manda os itens já prontos, com
// os mesmos endereços (hrefObras) e contagens (filtrarObras) das pílulas.
// Componente de cliente só para FECHAR o painel (ao navegar e ao tocar no
// filtro que já está ativo).

import Link from "next/link";
import { useEffect, useRef } from "react";
import { GRUPO_CABECALHO } from "@/lib/navegacao";
import { IconeSetaBaixo } from "./icones";

export type ItemFiltro = {
  situacao: string;
  rotulo: string;
  contagem: number;
  href: string;
  // Classe da bolinha de cor ("bg-danger"), ou null quando o filtro não tem cor.
  bolinha: string | null;
  ativo: boolean;
};

export function FiltroCelular({ itens }: { itens: ItemFiltro[] }) {
  const painel = useRef<HTMLDetailsElement>(null);
  const ativo = itens.find((item) => item.ativo) ?? itens[0];

  // Fechar ao navegar: trocar de filtro (ou de busca) muda só o ?situacao=
  // (ou o ?q=), e a página reaproveita este componente com os itens novos.
  // O endereço do filtro ativo muda junto, então serve de sinal.
  useEffect(() => {
    if (painel.current) painel.current.open = false;
  }, [ativo.href]);

  const fechar = () => {
    if (painel.current) painel.current.open = false;
  };

  return (
    // name: o mesmo grupo da busca do cabeçalho. O navegador deixa só
    // um deles aberto: abrir o filtro fecha os outros, e vice-versa.
    <details ref={painel} name={GRUPO_CABECALHO} className="group min-[900px]:hidden">
      {/* list-none + [&::-webkit-details-marker]:hidden escondem o triângulo padrão do <summary>. */}
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-semibold transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze [&::-webkit-details-marker]:hidden">
        <span className="sr-only">Filtrar por situação: </span>
        {ativo.bolinha && <span className={`size-2 shrink-0 rounded-full ${ativo.bolinha}`} aria-hidden="true" />}
        <span>
          {ativo.rotulo} <span className="font-normal text-muted">·</span>{" "}
          <span className="tabular-nums">{ativo.contagem}</span>
        </span>
        {/* A seta vira para cima com o painel aberto (sem animação). */}
        <IconeSetaBaixo className="ml-auto size-5 shrink-0 text-muted group-open:rotate-180" />
      </summary>

      <nav aria-label="Filtrar por situação" className="mt-2">
        <ul className="overflow-hidden rounded-lg border border-line bg-surface">
          {itens.map((item) => (
            <li key={item.situacao} className="border-b border-line last:border-b-0">
              <Link
                href={item.href}
                aria-current={item.ativo ? "true" : undefined}
                // O ativo não muda a URL, então o "fechar ao navegar" não
                // dispararia: tocar nele só fecha o painel.
                onClick={
                  item.ativo
                    ? (evento) => {
                        evento.preventDefault();
                        fechar();
                      }
                    : undefined
                }
                className={`flex min-h-11 items-center gap-2 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bronze ${
                  item.ativo ? "bg-bronze-strong text-white" : "text-ink transition-colors duration-150 hover:bg-bg"
                }`}
              >
                {item.bolinha && <span className={`size-2 shrink-0 rounded-full ${item.bolinha}`} aria-hidden="true" />}
                {item.rotulo}
                <span className={`ml-auto tabular-nums ${item.ativo ? "text-white/80" : "text-muted"}`}>{item.contagem}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}
