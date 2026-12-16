// Abas da ficha da obra, guardadas na URL (?aba=dados|compras|financeiro|fotos).
// Na URL porque assim a aba sobrevive ao F5, ao voltar/avançar do navegador
// e aos redirecionamentos das actions (cada action volta para a aba dela).
// Função pura: o valor do parâmetro nunca vai para a tela nem para o banco;
// qualquer coisa fora da lista vira a aba padrão.

export const ABAS = ["dados", "compras", "financeiro", "fotos"] as const;
export type Aba = (typeof ABAS)[number];
export const ABA_PADRAO: Aba = "dados";

export const ROTULO_ABA: Record<Aba, string> = {
  dados: "Dados da obra",
  compras: "Compras",
  financeiro: "Financeiro",
  fotos: "Fotos",
};

// No celular (< 900px), "Dados da obra" vira "Dados" para as 4 abas caberem
// em 390px sem rolar (decisão de projeto, 15/12/2026). As outras não mudam.
export const ROTULO_CURTO_ABA: Record<Aba, string> = { ...ROTULO_ABA, dados: "Dados" };

export function lerAba(parametro: string | string[] | undefined): Aba {
  const valor = Array.isArray(parametro) ? parametro[0] : parametro;
  return (ABAS as readonly string[]).includes(valor ?? "") ? (valor as Aba) : ABA_PADRAO;
}

// Endereço de uma aba: a padrão fica sem ?aba= (link limpo); parâmetros
// extras (ex.: a faixa ?financeiro=1) e a âncora vêm depois.
export function hrefDaAba(obraId: string, aba: Aba, ancora?: string, extras: Record<string, string> = {}): string {
  const busca = new URLSearchParams();
  if (aba !== ABA_PADRAO) busca.set("aba", aba);
  for (const [nome, valor] of Object.entries(extras)) busca.set(nome, valor);
  const texto = busca.toString();
  return `/obras/${obraId}${texto ? `?${texto}` : ""}${ancora ? `#${ancora}` : ""}`;
}
