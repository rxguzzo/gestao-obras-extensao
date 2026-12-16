// Selo da situação da obra e estado de cada compra (Tarefa 5a). Sempre texto
// + bolinha colorida, nunca só cor. Mesmas cores da linha de comparação
// (comparacao.tsx): success, warning (bolinha) + warning-text (texto), danger.

import { ROTULO_ESTADO, type EstadoCompra } from "@/lib/compras/estado";
import { ROTULO_PARCELA, type EstadoParcela } from "@/lib/financeiro/parcelas";
import type { TextoSituacao } from "@/lib/obras/situacao";
import { BOLINHA, TEXTO } from "./comparacao";

const BORDA: Record<TextoSituacao["tom"], string> = {
  success: "border-success",
  warning: "border-warning",
  danger: "border-danger",
  neutro: "border-line",
};

// Pill: "● Atrasada", "● No prazo", "● Entregue com atraso (2 dias)".
export function SeloSituacao({ texto }: { texto: TextoSituacao }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${BORDA[texto.tom]} ${TEXTO[texto.tom]}`}
    >
      <span className={`size-2 shrink-0 rounded-full ${BOLINHA[texto.tom]}`} aria-hidden="true" />
      {texto.rotulo}
    </span>
  );
}

// Cor de cada estado: o que pede atenção em warning (coerente com "Em risco"
// na obra); "A pedir" e "A caminho" neutros (o texto já diferencia).
const TOM_ESTADO: Record<EstadoCompra, TextoSituacao["tom"]> = {
  aguardando_medicao: "neutro",
  a_pedir: "neutro",
  a_caminho: "neutro",
  pedido_esquecido: "warning",
  chegada_atrasada: "warning",
  chegou: "success",
};

export function EstadoDaCompra({ estado }: { estado: EstadoCompra }) {
  const tom = TOM_ESTADO[estado];
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-semibold ${TEXTO[tom]}`}>
      <span className={`size-2 shrink-0 rounded-full ${BOLINHA[tom]}`} aria-hidden="true" />
      {ROTULO_ESTADO[estado]}
    </span>
  );
}

// Estado de cada parcela (Etapa 5): vencida em danger (dinheiro atrasado),
// vence hoje em warning, recebida em success, a vencer neutro.
const TOM_PARCELA: Record<EstadoParcela, TextoSituacao["tom"]> = {
  recebida: "success",
  vencida: "danger",
  vence_hoje: "warning",
  a_vencer: "neutro",
};

export function EstadoDaParcela({ estado }: { estado: EstadoParcela }) {
  const tom = TOM_PARCELA[estado];
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-semibold ${TEXTO[tom]}`}>
      <span className={`size-2 shrink-0 rounded-full ${BOLINHA[tom]}`} aria-hidden="true" />
      {ROTULO_PARCELA[estado]}
    </span>
  );
}
