"use client";

import { useActionState, type FormEvent } from "react";
import { Botao } from "@/components/botao";
import { classeCampo } from "@/components/campo";
import { MENSAGEM_LINK_ENVIADO } from "@/lib/auth/erros-login";
import { pedirLinkDeSenha, type EstadoEsqueciSenha } from "./actions";

const estadoInicial: EstadoEsqueciSenha = { enviado: false, erro: null, email: "" };

// Aviso nativo do navegador em português (mesmo padrão do login).
function avisarEmPortugues(evento: FormEvent<HTMLInputElement>) {
  const campo = evento.currentTarget;
  campo.setCustomValidity(
    campo.validity.valueMissing ? "Preencha o e-mail." : "Digite um e-mail válido, como nome@exemplo.com.",
  );
}

export function FormularioEsqueciSenha() {
  const [estado, acao, enviando] = useActionState(pedirLinkDeSenha, estadoInicial);

  return (
    <form action={acao} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-semibold">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          onInvalid={avisarEmPortugues}
          onInput={(e) => e.currentTarget.setCustomValidity("")}
          defaultValue={estado.email}
          // key: depois do envio, o campo volta vazio.
          key={estado.enviado ? "enviado" : "editando"}
          className={classeCampo}
        />
      </div>

      {/* role="status" para a confirmação (não é erro); role="alert" para erro. */}
      {estado.enviado && (
        <p role="status" className="rounded-lg border border-line bg-bronze-soft p-3 text-sm text-ink">
          {MENSAGEM_LINK_ENVIADO}
        </p>
      )}
      {estado.erro && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {estado.erro}
        </p>
      )}

      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Enviando…" : "Enviar link"}
      </Botao>
    </form>
  );
}
