"use client";

// Formulários do menu ⋯ de cada foto (Etapa 4): definir como capa, mudar a
// etapa e excluir. Como os das parcelas: um formulário pequeno por ação,
// com useActionState para o envio e a mensagem de erro.

import { useActionState, useId, type ReactNode } from "react";
import { Botao } from "@/components/botao";
import { classeSelect } from "@/components/campo";
import { IconeEstrela, IconeLixeira } from "@/components/icones";
import { ETAPAS, type Etapa } from "@/lib/obras/etapas";
import { definirCapa, excluirFoto, mudarEtapaDaFoto, type EstadoFoto } from "../actions-fotos";

const SEM_ERRO: EstadoFoto = { erro: null };

// Filtro e página da galeria, para a ação voltar ao mesmo lugar.
export type Volta = { filtroEtapa: string; pagina: string };

function Ocultos({ volta, extras = {} }: { volta: Volta; extras?: Record<string, string> }) {
  return (
    <>
      {Object.entries({ ...volta, ...extras }).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
    </>
  );
}

function Erro({ erro }: { erro: string | null }) {
  return erro ? (
    <p role="alert" className="text-sm font-semibold text-danger">
      {erro}
    </p>
  ) : null;
}

function Formulario({
  acao,
  volta,
  extras,
  children,
}: {
  acao: (estado: EstadoFoto, formData: FormData) => Promise<EstadoFoto>;
  volta: Volta;
  extras?: Record<string, string>;
  children: (enviando: boolean) => ReactNode;
}) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, SEM_ERRO);
  return (
    <form action={acaoDoForm} className="flex flex-col gap-2">
      <Ocultos volta={volta} extras={extras} />
      {children(enviando)}
      <Erro erro={estado.erro} />
    </form>
  );
}

export function FormularioCapa({ obraId, fotoId, volta }: { obraId: string; fotoId: string; volta: Volta }) {
  return (
    <Formulario acao={definirCapa.bind(null, obraId, fotoId)} volta={volta}>
      {(enviando) => (
        <Botao type="submit" variante="secundario" icone={<IconeEstrela />} disabled={enviando} className="w-full">
          Definir como capa
        </Botao>
      )}
    </Formulario>
  );
}

export function FormularioEtapa({ obraId, fotoId, etapa, volta }: { obraId: string; fotoId: string; etapa: Etapa; volta: Volta }) {
  const id = useId();
  return (
    <Formulario acao={mudarEtapaDaFoto.bind(null, obraId, fotoId)} volta={volta} extras={{ etapaVista: etapa }}>
      {(enviando) => (
        <div className="flex gap-2">
          <label htmlFor={id} className="sr-only">
            Etapa da foto
          </label>
          <select id={id} name="etapa" defaultValue={etapa} className={`${classeSelect} min-w-0 flex-1`}>
            {ETAPAS.map(({ id: valor, rotulo }) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
          <Botao type="submit" disabled={enviando}>
            Salvar
          </Botao>
        </div>
      )}
    </Formulario>
  );
}

export function FormularioExcluir({ obraId, fotoId, volta }: { obraId: string; fotoId: string; volta: Volta }) {
  return (
    <Formulario acao={excluirFoto.bind(null, obraId, fotoId)} volta={volta}>
      {(enviando) => (
        <>
          <p className="text-sm">A foto será apagada de vez, com a miniatura. Não dá para desfazer.</p>
          {/* O mesmo "Excluir" das parcelas: secundário com texto em danger. */}
          <Botao type="submit" variante="secundario" icone={<IconeLixeira />} disabled={enviando} className="w-full text-danger!">
            Excluir foto
          </Botao>
        </>
      )}
    </Formulario>
  );
}
