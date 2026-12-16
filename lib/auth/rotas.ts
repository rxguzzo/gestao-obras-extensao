// Regras de proteção das rotas, separadas do proxy de propósito:
// são funções "puras" (só recebem dados e devolvem true/false, sem acessar
// cookies, rede ou Next.js). Por isso dá para testá-las com o Vitest sem
// subir o servidor.

// Únicas rotas acessíveis sem login (ver seção Segurança do CLAUDE.md).
// Comparação exata, de propósito: "/login-falso" NÃO é pública.
// /auth/confirmar e /esqueci-senha (Sessão 2 da Etapa 1): o link do e-mail
// chega sem login, e quem esqueceu a senha também não está logado.
// /definir-senha NÃO é pública: precisa da sessão criada pelo link.
const ROTAS_PUBLICAS = new Set(["/login", "/api/health", "/auth/confirmar", "/esqueci-senha"]);

export function deveRedirecionarParaLogin(caminho: string, estaLogado: boolean): boolean {
  return !estaLogado && !ROTAS_PUBLICAS.has(caminho);
}

// Quem já entrou não precisa ver o formulário de login de novo.
export function deveRedirecionarParaInicio(caminho: string, estaLogado: boolean): boolean {
  return estaLogado && caminho === "/login";
}
