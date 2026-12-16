// Classes visuais compartilhadas pelos campos dos formulários (login, clientes...).
// Os botões ficam em components/botao.tsx.
// Ficam num lugar só para todos os campos e botões terem a mesma cara.

// Campo de texto. Altura de 44px (h-11): alvo de toque confortável no celular.
export const classeCampo =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze " +
  "aria-invalid:border-danger";

// Mesmo visual, para <textarea> (altura livre em vez de 44px fixos).
export const classeAreaTexto =
  "min-h-28 w-full rounded-lg border border-line bg-surface px-3 py-2 text-base text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze " +
  "aria-invalid:border-danger";

// <select> com o mesmo visual dos campos. Mantemos a seta nativa do
// navegador (é a do mockup e funciona bem no celular).
export const classeSelect =
  "h-11 w-full rounded-lg border border-line bg-surface px-3 text-base text-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-bronze " +
  "aria-invalid:border-danger";
