// Campo de busca das páginas de lista, o mesmo no celular (painel da 🔍 do
// cabeçalho, acoes-celular.tsx) e no desktop (barra branca do topo,
// barra-topo.tsx). O alvo (obras ou clientes) vem de acoesDoCabecalho e
// define para onde o formulário leva e os textos (BUSCAS, lib/navegacao.ts).
//
// É um formulário GET: buscar "palmeiras" abre /obras?q=palmeiras. O <Form>
// do Next.js navega sem recarregar a página e, sem JavaScript, funciona como
// um <form> comum. O texto só é usado para filtrar a lista em memória, no
// servidor; nunca entra numa consulta ao banco.

import Form from "next/form";
import type { Ref } from "react";
import { BUSCAS, type AlvoBusca } from "@/lib/navegacao";
import { LIMITE_BUSCA } from "@/lib/obras/filtro";
import { IconeBusca } from "./icones";

export function CampoBusca({
  alvo,
  id,
  q,
  situacao = null,
  campoRef,
  className = "",
}: {
  alvo: AlvoBusca;
  // id do campo (ligado ao <label>): diferente no celular e no desktop,
  // porque os dois formulários existem na página ao mesmo tempo.
  id: string;
  // Texto já buscado (só na página do próprio alvo; nas outras, "").
  q: string;
  // Filtro de situação de /obras, levado junto num campo escondido.
  situacao?: string | null;
  // O celular usa para pôr o foco no campo quando a busca abre.
  campoRef?: Ref<HTMLInputElement>;
  className?: string;
}) {
  const busca = BUSCAS[alvo];
  return (
    <Form action={busca.action} role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">
        {busca.placeholder}
      </label>
      <IconeBusca className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={campoRef}
        // key: quando a busca muda (de uma busca para outra), o campo
        // recomeça com o texto novo (defaultValue só vale na montagem).
        key={q}
        id={id}
        name="q"
        type="search"
        // A tecla Enter do teclado do celular aparece como "Buscar".
        enterKeyHint="search"
        defaultValue={q}
        maxLength={LIMITE_BUSCA}
        placeholder={busca.placeholder}
        // Texto de 16px no celular: abaixo disso, o Safari do iPhone dá zoom
        // na página ao tocar no campo. Na barra do topo (desktop), 14px.
        className="h-11 w-full rounded-lg border border-line bg-surface pr-3 pl-9 text-base placeholder:text-muted min-[900px]:text-sm focus-visible:outline-2 focus-visible:outline-bronze"
      />
      {situacao && <input type="hidden" name="situacao" value={situacao} />}
    </Form>
  );
}
