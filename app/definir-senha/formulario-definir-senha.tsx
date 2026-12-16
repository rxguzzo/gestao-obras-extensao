"use client";

import { useActionState, useState } from "react";
import { Botao } from "@/components/botao";
import { CampoSenha } from "@/components/campo-senha";
import { IconeCheck } from "@/components/icones";
import { REQUISITOS_SENHA } from "@/lib/auth/senha";
import { definirSenha, type EstadoDefinirSenha } from "./actions";

const estadoInicial: EstadoDefinirSenha = { erro: null };

// Formulário de CLIENTE: a lista de requisitos acompanha a digitação, para a
// pessoa ver o que falta ANTES de enviar. A regra é a mesma do servidor
// (lib/auth/senha.ts); o servidor confere de novo de qualquer jeito.
export function FormularioDefinirSenha() {
  const [estado, acao, enviando] = useActionState(definirSenha, estadoInicial);
  const [senha, setSenha] = useState("");

  return (
    <form action={acao} className="flex flex-col gap-4">
      <CampoSenha
        id="senha"
        name="senha"
        rotulo="Nova senha"
        autoComplete="new-password"
        required
        maxLength={72}
        aria-describedby="requisitos-senha"
        value={senha}
        onChange={(e) => setSenha(e.currentTarget.value)}
      />

      {/* Texto + ícone, nunca só cor (DESIGN.md). */}
      <ul id="requisitos-senha" className="flex flex-col gap-1 text-sm" aria-label="Requisitos da senha">
        {REQUISITOS_SENHA.map((requisito) => {
          const atende = requisito.atende(senha);
          return (
            <li key={requisito.id} className={`flex items-center gap-2 ${atende ? "text-success" : "text-muted"}`}>
              {atende ? (
                <IconeCheck className="size-4 shrink-0" />
              ) : (
                <span className="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
                  <span className="size-1.5 rounded-full bg-current" />
                </span>
              )}
              <span>
                {requisito.texto}
                <span className="sr-only">{atende ? ": ok" : ": falta"}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <CampoSenha
        id="confirmacao"
        name="confirmacao"
        rotulo="Repita a nova senha"
        nomeNoBotao="a senha repetida"
        autoComplete="new-password"
        required
        maxLength={72}
      />

      {estado.erro && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {estado.erro}
        </p>
      )}

      <Botao type="submit" disabled={enviando} className="w-full">
        {enviando ? "Salvando…" : "Salvar senha e entrar"}
      </Botao>
    </form>
  );
}
