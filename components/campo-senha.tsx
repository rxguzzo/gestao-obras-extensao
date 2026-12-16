"use client";

import { useState, type InputHTMLAttributes } from "react";
import { classeCampo } from "@/components/campo";
import { IconeOlho, IconeOlhoRiscado } from "@/components/icones";

// Campo de senha com o botão "mostrar/ocultar" (DESIGN.md, tela de login),
// usado no login e no "Definir senha". O resto das props vai direto para o
// <input> (name, autoComplete, required, onInvalid...).
// nomeNoBotao completa o aria-label do olho ("Mostrar <nome>"); por padrão, o
// rótulo em minúsculas ("Senha" → "Mostrar senha").
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  id: string;
  rotulo: string;
  nomeNoBotao?: string;
};

export function CampoSenha({ id, rotulo, nomeNoBotao = rotulo.toLowerCase(), className, ...resto }: Props) {
  const [mostrar, setMostrar] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      <div className="relative">
        <input id={id} type={mostrar ? "text" : "password"} className={`${classeCampo} pr-12 ${className ?? ""}`} {...resto} />
        <button
          type="button"
          onClick={() => setMostrar((atual) => !atual)}
          aria-label={mostrar ? `Ocultar ${nomeNoBotao}` : `Mostrar ${nomeNoBotao}`}
          aria-pressed={mostrar}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted transition-colors duration-150 hover:text-ink focus-visible:outline-2 focus-visible:outline-bronze"
        >
          {mostrar ? <IconeOlhoRiscado className="size-5" /> : <IconeOlho className="size-5" />}
        </button>
      </div>
    </div>
  );
}
