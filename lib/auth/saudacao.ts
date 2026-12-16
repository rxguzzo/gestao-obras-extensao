// Nome do usuário para a saudação da página inicial ("Bom dia, Carlos").
//
// O nome vem do user_metadata da sessão do Supabase (campo "nome",
// preenchido no painel do Supabase). ATENÇÃO: o próprio usuário consegue
// alterar o user_metadata pela API. Por isso ele serve SÓ para exibir texto;
// nunca para decidir permissão ou acesso a dados.

const LIMITE_NOME = 60;

// Recebe "unknown" de propósito: o conteúdo do metadata não é confiável,
// então conferimos tipo e formato antes de usar.
export function nomeParaExibir(metadata: unknown): string | null {
  if (typeof metadata !== "object" || metadata === null) return null;
  const nome = (metadata as { nome?: unknown }).nome;
  if (typeof nome !== "string") return null;
  const limpo = nome.trim();
  return limpo === "" ? null : limpo.slice(0, LIMITE_NOME);
}

// Hora (0 a 23) em São Paulo. O servidor (Vercel) roda em UTC, então a
// hora do relógio dele não serve. Recebe o "agora" como parâmetro pelo mesmo
// motivo do hojeEmSaoPaulo: os testes fixam o instante. hourCycle "h23"
// garante meia-noite = 0 (alguns ambientes devolvem "24").
const HORA_SAO_PAULO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  hour: "numeric",
  hourCycle: "h23",
});

export function horaEmSaoPaulo(agora: Date): number {
  return Number(HORA_SAO_PAULO.format(agora));
}

// "Bom dia" das 5h às 11h59, "Boa tarde" das 12h às 17h59 e "Boa noite" no
// resto (madrugada incluída). Sem nome, "Bom dia!": o e-mail nunca aparece.
export function saudacaoDoHorario(hora: number, nome: string | null): string {
  const cumprimento = hora >= 5 && hora < 12 ? "Bom dia" : hora >= 12 && hora < 18 ? "Boa tarde" : "Boa noite";
  return nome ? `${cumprimento}, ${nome}` : `${cumprimento}!`;
}
