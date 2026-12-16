// A imagem da obra no cabeçalho da ficha e nos cards escuros: com capa, a
// miniatura da capa (link assinado); sem capa, nenhuma imagem (fica o fundo
// ink liso), sem o selo "Capa".
export function imagemDaObra(miniaturaDaCapa: string | null): { src: string | null; ehCapa: boolean } {
  return miniaturaDaCapa ? { src: miniaturaDaCapa, ehCapa: true } : { src: null, ehCapa: false };
}
