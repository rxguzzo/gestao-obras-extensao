// Regras do link que chega por e-mail (convite e "esqueci minha senha").
// Funções PURAS, testadas em confirmacao.test.ts.

// Destinos FIXOS do /auth/confirmar. De propósito não existe ?next=: um
// destino vindo da URL permitiria montar um link verdadeiro do sistema que
// leva a pessoa para outro site depois de entrar (redirecionamento aberto).
export const DESTINO_DEFINIR_SENHA = "/definir-senha";
export const DESTINO_LINK_INVALIDO = "/esqueci-senha?link=invalido";

// Só os dois tipos que o sistema usa. Os outros (signup, email_change,
// magiclink) não existem aqui: sem cadastro aberto e sem troca de e-mail.
const TIPOS_ACEITOS = new Set(["invite", "recovery"] as const);
export type TipoConfirmacao = "invite" | "recovery";

// O token_hash do Supabase é hexadecimal; aceitamos uma folga (letras,
// números, _ e -) e recusamos o resto antes de chamar o Supabase.
const FORMATO_TOKEN = /^[A-Za-z0-9_-]{1,200}$/;

export function lerParametrosConfirmacao(
  params: URLSearchParams,
): { tokenHash: string; tipo: TipoConfirmacao } | null {
  // get() devolve o PRIMEIRO valor quando o parâmetro se repete.
  const tokenHash = params.get("token_hash") ?? "";
  const tipo = params.get("type") ?? "";
  if (!FORMATO_TOKEN.test(tokenHash)) return null;
  if (!TIPOS_ACEITOS.has(tipo as TipoConfirmacao)) return null;
  return { tokenHash, tipo: tipo as TipoConfirmacao };
}

// Quanto tempo depois de abrir o link a pessoa ainda pode definir a senha.
export const JANELA_DEFINIR_SENHA_S = 60 * 60;
// Folga para pequenas diferenças de relógio entre o Supabase e a Vercel.
const FOLGA_RELOGIO_S = 60;

// Métodos de entrada por LINK, como o Supabase grava na declaração "amr"
// (Authentication Methods References) do token. "recovery" e "invite" são
// os do verifyOtp; "otp" e "magiclink" ficam por segurança de versão.
// "password" (login normal) NÃO entra: quem entrou por senha não troca a
// senha por esta tela (sem saber a atual).
const METODOS_DE_LINK = new Set(["recovery", "invite", "otp", "magiclink"]);

// Recebe o "amr" do token JÁ VALIDADO pelo getClaims (assinado pelo
// Supabase, então não dá para forjar no navegador) e o "agora" em segundos.
export function podeDefinirSenha(amr: unknown, agoraSegundos: number): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((entrada) => {
    if (typeof entrada !== "object" || entrada === null) return false;
    const { method, timestamp } = entrada as { method?: unknown; timestamp?: unknown };
    if (typeof method !== "string" || !METODOS_DE_LINK.has(method)) return false;
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp)) return false;
    const idade = agoraSegundos - timestamp;
    return idade >= -FOLGA_RELOGIO_S && idade <= JANELA_DEFINIR_SENHA_S;
  });
}
