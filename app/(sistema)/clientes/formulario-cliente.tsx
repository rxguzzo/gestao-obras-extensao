"use client";

// Formulário usado no cadastro E na edição de cliente. Quem chama decide
// qual action usar (criarCliente ou atualizarCliente) e os valores iniciais.

import { useActionState } from "react";
import { Botao } from "@/components/botao";
import { classeAreaTexto, classeCampo } from "@/components/campo";
import type { EntradaCliente } from "@/lib/clientes/validacao";
import { LIMITE_NOME, LIMITE_OBSERVACOES } from "@/lib/clientes/validacao";
import type { EstadoFormularioCliente } from "./actions";

type Props = {
  acao: (estado: EstadoFormularioCliente, formData: FormData) => Promise<EstadoFormularioCliente>;
  valoresIniciais: EntradaCliente;
};

export function FormularioCliente({ acao, valoresIniciais }: Props) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, {
    erros: {},
    erroGeral: null,
    valores: valoresIniciais,
  });
  const { erros, valores } = estado;

  return (
    // noValidate: desliga os balões de erro do navegador, para todas as
    // mensagens virem do servidor, em português e no mesmo lugar.
    <form action={acaoDoForm} noValidate className="flex flex-col gap-5">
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
          maxLength={LIMITE_NOME}
          defaultValue={valores.nome}
          // aria-invalid + aria-describedby: o leitor de tela lê o erro junto com o campo.
          aria-invalid={erros.nome ? true : undefined}
          aria-describedby={erros.nome ? "erro-nome" : undefined}
          className={classeCampo}
        />
        <MensagemErro id="erro-nome" texto={erros.nome} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="telefone" className="text-sm font-semibold">
          Telefone
        </label>
        <input
          id="telefone"
          name="telefone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(11) 99999-9999"
          defaultValue={valores.telefone}
          aria-invalid={erros.telefone ? true : undefined}
          aria-describedby={erros.telefone ? "erro-telefone" : "dica-telefone"}
          className={classeCampo}
        />
        {erros.telefone ? (
          <MensagemErro id="erro-telefone" texto={erros.telefone} />
        ) : (
          <p id="dica-telefone" className="text-sm text-muted">
            Com DDD. Pode digitar com ou sem traços e parênteses.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="observacoes" className="text-sm font-semibold">
          Observações
        </label>
        <textarea
          id="observacoes"
          name="observacoes"
          maxLength={LIMITE_OBSERVACOES}
          defaultValue={valores.observacoes}
          aria-invalid={erros.observacoes ? true : undefined}
          aria-describedby={erros.observacoes ? "erro-observacoes" : undefined}
          className={classeAreaTexto}
        />
        <MensagemErro id="erro-observacoes" texto={erros.observacoes} />
      </div>

      <div>
        <Botao type="submit" disabled={enviando}>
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
