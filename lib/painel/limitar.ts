// Corta uma lista para mostrar só os primeiros itens (ex.: "Obras atrasadas"
// no Início mostra no máximo 5). Função PURA: não muda a lista recebida nem a
// ordem; quem chama decide o que fazer com os que ficaram de fora (no
// Início, o link "Ver todas as N obras atrasadas").
export function limitarLista<T>(itens: readonly T[], max: number): { visiveis: T[]; restantes: number } {
  return { visiveis: itens.slice(0, max), restantes: Math.max(0, itens.length - max) };
}
