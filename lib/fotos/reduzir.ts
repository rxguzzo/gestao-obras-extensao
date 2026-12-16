// Medidas da foto reduzida: o lado maior vai até o limite (1.600 px na foto,
// 480 px na miniatura), mantendo a proporção. Nunca amplia uma foto menor.
// Função pura; o desenho no canvas fica em reduzir-no-navegador.ts.

export const LADO_FOTO = 1600;
export const LADO_MINIATURA = 480;

export function medidasReduzidas(largura: number, altura: number, ladoMaior: number) {
  const escala = Math.min(1, ladoMaior / Math.max(largura, altura));
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  };
}
