"use client";

// Componente de CLIENTE porque tem interação no navegador: mostrar/ocultar
// senha (components/campo-senha.tsx) e o estado "Entrando…" enquanto a
// action roda no servidor.

import Link from "next/link";
import { useActionState, type FormEvent } from "react";
import { Botao } from "@/components/botao";
import { classeCampo } from "@/components/campo";
import { CampoSenha } from "@/components/campo-senha";
import { LINK_TEXTO } from "@/components/link-texto";
import { entrar, type EstadoLogin } from "./actions";

const estadoInicial: EstadoLogin = { erro: null, email: "" };

// Os avisos do próprio navegador ("Preencha este campo") saem no idioma do
// navegador, que pode estar em inglês. Aqui trocamos pelo texto em
// português: no "invalid" (o navegador vai mostrar o aviso) definimos a
// mensagem; ao digitar, limpamos, para o campo voltar a valer.
const AVISOS: Record<string, { vazio: string; formato?: string }> = {
  email: { vazio: "Preencha o e-mail.", formato: "Digite um e-mail válido, como nome@exemplo.com." },
  senha: { vazio: "Preencha a senha." },
};

function avisarEmPortugues(evento: FormEvent<HTMLInputElement>) {
  const campo = evento.currentTarget;
  const aviso = AVISOS[campo.name];
  if (!aviso) return;
  campo.setCustomValidity(campo.validity.valueMissing ? aviso.vazio : (aviso.formato ?? ""));
}

function limparAviso(evento: FormEvent<HTMLInputElement>) {
  evento.currentTarget.setCustomValidity("");
}

export function FormularioLogin() {
  // useActionState liga o formulário à server action e devolve:
  // o último estado retornado, a função para o <form action> e se está enviando.
  const [estado, acao, enviando] = useActionState(entrar, estadoInicial);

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
          onInput={limparAviso}
          defaultValue={estado.email}
          className={classeCampo}
        />
      </div>

      <CampoSenha
        id="senha"
        name="senha"
        rotulo="Senha"
        autoComplete="current-password"
        required
        onInvalid={avisarEmPortugues}
        onInput={limparAviso}
      />

      {/* Fica logo abaixo da senha, onde a pessoa percebe que esqueceu. */}
      <Link href="/esqueci-senha" className={`${LINK_TEXTO} -mt-1 self-start py-1 text-sm`}>
        Esqueci minha senha
      </Link>

      {/* role="alert" faz leitores de tela anunciarem o erro assim que aparece. */}
      {estado.erro && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {estado.erro}
        </p>
      )}

      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Entrando…" : "Entrar"}
      </Botao>
    </form>
  );
}
