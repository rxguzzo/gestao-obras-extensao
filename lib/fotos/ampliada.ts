// Navegação da visualização ampliada (funções puras).

// Anterior e próxima, sem dar a volta: na primeira foto não há anterior, e
// na última não há próxima (a seta fica desabilitada).
export function vizinhas(indice: number, total: number) {
  return {
    anterior: indice > 0 ? indice - 1 : null,
    proxima: indice < total - 1 ? indice + 1 : null,
  };
}

// Deslizar no celular: só troca de foto se o dedo andou mais de 50 px na
// horizontal e mais na horizontal que na vertical (rolar não troca).
export const DISTANCIA_MINIMA = 50;

export function direcaoDoGesto(dx: number, dy: number): "anterior" | "proxima" | null {
  if (Math.abs(dx) < DISTANCIA_MINIMA || Math.abs(dx) <= Math.abs(dy)) return null;
  return dx < 0 ? "proxima" : "anterior";
}
