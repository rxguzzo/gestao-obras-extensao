"use client";

// Os dois formulários que mudam a etapa: "Avançar" (card ETAPA ATUAL) e
// "Corrigir etapa" (rodapé da edição). São componentes de cliente por causa
// do useActionState (estado de envio e mensagem de erro).
//
// Quem usa estes componentes passa key={etapa}: quando a etapa muda, o
// React recria o formulário do zero (sem "Avançando…" ou erro antigos, e
// com a opção certa marcada no select). Mesmo motivo das outras keys:
// o <Activity> do Next.js guarda o estado entre navegações.

import { useActionState } from "react";
import { Botao } from "@/components/botao";
import { classeSelect } from "@/components/campo";
import { IconeCadeado, IconeSetaDireita } from "@/components/icones";
import { ETAPAS, type Etapa } from "@/lib/obras/etapas";
import type { EstadoEtapa } from "./actions-etapa";

type Acao = (estado: EstadoEtapa, formData: FormData) => Promise<EstadoEtapa>;

const SEM_ERRO: EstadoEtapa = { erro: null };

type PropsAvancar = {
  acao: Acao;
  etapaAtual: Etapa;
  rotuloProxima: string;
  // id da lista "Falta para avançar" (no card); vazio/ausente = nada falta.
  idListaFaltando?: string;
};

export function AvancarEtapa({ acao, etapaAtual, rotuloProxima, idListaFaltando }: PropsAvancar) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, SEM_ERRO);
  const bloqueado = Boolean(idListaFaltando);

  return (
    <form action={acaoDoForm} className="flex w-full flex-col gap-2 min-[900px]:w-auto min-[900px]:items-end">
      {/* A etapa que a pessoa está vendo: o servidor só avança se o banco
          ainda estiver nela (trava contra duas abas, dois cliques, os dois sócios). */}
      <input type="hidden" name="etapaVista" value={etapaAtual} />
      {/* Bloqueado = aria-disabled, e NÃO o atributo disabled: o disabled tira
          o botão do teclado (Tab pula ele) e a pessoa não descobre o porquê.
          Com aria-disabled ele continua focável, o leitor de tela anuncia
          "indisponível" e lê a lista do que falta (aria-describedby). Se o
          clique acontecer, o servidor recusa mesmo assim. */}
      <Botao
        type="submit"
        disabled={enviando}
        aria-disabled={bloqueado ? "true" : undefined}
        aria-describedby={idListaFaltando}
        className={`w-full min-[900px]:w-auto ${bloqueado ? "cursor-not-allowed opacity-60" : ""}`}
      >
        {bloqueado && <IconeCadeado />}
        {enviando ? "Avançando…" : `Avançar para: ${rotuloProxima}`}
        {!enviando && !bloqueado && <IconeSetaDireita />}
      </Botao>
      <ErroComLista estado={estado} />
    </form>
  );
}

// Mensagem de erro do servidor e, se houver, a lista do que falta.
function ErroComLista({ estado, id }: { estado: EstadoEtapa; id?: string }) {
  if (!estado.erro) return null;
  return (
    <div id={id} role="alert" className="text-sm font-semibold text-danger">
      <p>{estado.erro}</p>
      {estado.faltando && estado.faltando.length > 0 && (
        <ul className="mt-1 list-disc pl-5 font-normal">
          {estado.faltando.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CorrigirEtapa({ acao, etapaAtual }: { acao: Acao; etapaAtual: Etapa }) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, SEM_ERRO);

  return (
    <form action={acaoDoForm} className="flex w-full flex-col gap-2 sm:w-auto">
      <div className="flex flex-wrap items-center gap-3">
        {/* No celular, o rótulo ocupa a linha toda e o select ganha espaço. */}
        <label htmlFor="corrigir-etapa" className="w-full text-sm text-muted sm:w-auto">
          Corrigir etapa
        </label>
        {/* A etapa que a pessoa está vendo. O servidor só grava se o banco
            ainda estiver nela (trava contra duas abas / os dois sócios). */}
        <input type="hidden" name="etapaVista" value={etapaAtual} />
        <select
          id="corrigir-etapa"
          name="etapa"
          defaultValue={etapaAtual}
          aria-invalid={estado.erro ? true : undefined}
          aria-describedby={estado.erro ? "erro-corrigir-etapa" : undefined}
          // classeSelect tem w-full; a partir de 640px (sm:) o select passa a
          // ter só a largura do conteúdo, para caber na linha com o botão.
          className={`${classeSelect} min-w-0 flex-1 sm:w-auto sm:flex-none`}
        >
          {ETAPAS.map((etapa) => (
            <option key={etapa.id} value={etapa.id}>
              {etapa.rotulo}
            </option>
          ))}
        </select>
        <Botao type="submit" variante="secundario" disabled={enviando}>
          {enviando ? "Alterando…" : "Alterar etapa"}
        </Botao>
      </div>
      {/* Para frente, o servidor confere cada etapa do caminho e devolve o que falta. */}
      <ErroComLista estado={estado} id="erro-corrigir-etapa" />
    </form>
  );
}
