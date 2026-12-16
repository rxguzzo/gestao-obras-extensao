// Visual dos links de texto bronze ("Ver cliente", "Limpar busca", "← Voltar",
// "Ver todas as N obras atrasadas"...), num lugar só para todos terem o MESMO
// hover: o texto escurece para ink e fica sublinhado. Os links que já são
// sublinhados (os que ficam soltos no meio do texto) acrescentam "underline".
// O tamanho da fonte e o espaçamento ficam com quem usa.
export const LINK_TEXTO =
  "font-semibold text-bronze-strong underline-offset-2 transition-colors duration-150 " +
  "hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-bronze";
