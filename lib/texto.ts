// Regras de texto compartilhadas pelas validações.

// Caracteres de controle: os "invisíveis" de 0 a 31 (inclui quebra de linha
// \n, retorno \r e tabulação \t) e o 127 (DEL). Num campo de UMA linha (nome,
// endereço) eles só aparecem quando alguém cola texto de outro lugar ou
// chama a API direto, e bagunçam a tela e as buscas.
// O mesmo teste existe no banco: CHECK (campo !~ '[[:cntrl:]]').
const CONTROLE = /[\u0000-\u001f\u007f]/;

export const ERRO_UMA_LINHA = "Use apenas uma linha, sem caracteres especiais de controle.";

export function temCaractereDeControle(texto: string): boolean {
  return CONTROLE.test(texto);
}
