"use client";

// Formulário de material (cadastro e edição). Quem chama escolhe a action,
// os valores iniciais e, na edição, os valores "vistos" para a trava.

import { useActionState } from "react";
import { Botao } from "@/components/botao";
import { classeCampo } from "@/components/campo";
import { LIMITE_NOME_MATERIAL, type EntradaMaterial } from "@/lib/materiais/validacao";
import type { EstadoFormularioMaterial } from "./actions";

type Props = {
  acao: (estado: EstadoFormularioMaterial, formData: FormData) => Promise<EstadoFormularioMaterial>;
  valoresIniciais: EntradaMaterial;
  // Só na edição: o nome e o prazo como estavam no banco quando a página
  // abriu. Vão em campos ocultos para a trava otimista (ver actions.ts).
  vistos?: { nome: string; prazo: string };
};

export function FormularioMaterial({ acao, valoresIniciais, vistos }: Props) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, {
    erros: {},
    erroGeral: null,
    valores: valoresIniciais,
  });
  const { erros, valores } = estado;

  return (
    // noValidate: as mensagens de erro vêm todas do servidor, em português.
    <form action={acaoDoForm} noValidate className="flex flex-col gap-5">
      {vistos && (
        <>
          <input type="hidden" name="nomeVisto" value={vistos.nome} />
          <input type="hidden" name="prazoVisto" value={vistos.prazo} />
        </>
      )}

      {estado.erroGeral && (
        <p role="alert" className="rounded-lg border border-danger bg-surface p-3 text-sm font-semibold text-danger">
          {estado.erroGeral}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="nome" className="text-sm font-semibold">
          Nome <span className="font-normal text-muted">(obrigatório)</span>
        </label>
        <input
          id="nome"
          name="nome"
          type="text"
          autoComplete="off"
          maxLength={LIMITE_NOME_MATERIAL}
          defaultValue={valores.nome}
          aria-required="true"
          aria-invalid={erros.nome ? true : undefined}
          aria-describedby={erros.nome ? "erro-nome" : undefined}
          className={classeCampo}
        />
        <MensagemErro id="erro-nome" texto={erros.nome} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="prazo" className="text-sm font-semibold">
          Prazo (em dias) <span className="font-normal text-muted">(obrigatório)</span>
        </label>
        <input
          id="prazo"
          name="prazo"
          type="text"
          // inputMode="numeric": no celular, abre o teclado só de números.
          inputMode="numeric"
          autoComplete="off"
          defaultValue={valores.prazo}
          aria-required="true"
          aria-invalid={erros.prazo ? true : undefined}
          aria-describedby={erros.prazo ? "erro-prazo" : "ajuda-prazo"}
          className={`${classeCampo} max-w-[160px] tabular-nums`}
        />
        {erros.prazo ? (
          <MensagemErro id="erro-prazo" texto={erros.prazo} />
        ) : (
          <p id="ajuda-prazo" className="text-sm text-muted">
            Alterar o prazo recalcula a data de iniciar das compras que não foram ajustadas manualmente.
          </p>
        )}
      </div>

      <div>
        <Botao type="submit" disabled={enviando} className="w-full sm:w-auto">
          {enviando ? "Salvando…" : "Salvar"}
        </Botao>
      </div>
    </form>
  );
}

function MensagemErro({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} className="text-sm font-semibold text-danger">
      {texto}
    </p>
  );
}
