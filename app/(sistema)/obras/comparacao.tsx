// Linha "Produção começou em 28/11 (2 dias antes do planejado)" (Tarefa 4c-3),
// usada no card "Dados da obra" da ficha e embaixo dos campos realizados da gaveta.
// Sempre texto + bolinha colorida (nunca só cor). Sem "use client": funciona
// tanto em componente de servidor quanto dentro do formulário (cliente).

import type { Comparacao } from "@/lib/obras/realizado";

// Cores do DESIGN.md. A bolinha usa a cor "cheia"; o texto do aviso usa
// warning-text, que tem contraste para leitura.
export const TEXTO: Record<Comparacao["tom"], string> = {
  success: "text-success",
  warning: "text-warning-text",
  danger: "text-danger",
  neutro: "text-muted",
};
export const BOLINHA: Record<Comparacao["tom"], string> = {
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutro: "bg-muted",
};

export function LinhaComparacao({ comparacao, id }: { comparacao: Comparacao; id?: string }) {
  return (
    <p id={id} className={`flex items-center gap-2 text-sm font-semibold ${TEXTO[comparacao.tom]}`}>
      <span className={`size-2 shrink-0 rounded-full ${BOLINHA[comparacao.tom]}`} aria-hidden="true" />
      {comparacao.texto}
    </p>
  );
}
