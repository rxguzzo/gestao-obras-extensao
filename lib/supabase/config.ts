// Lê a URL e a chave PUBLISHABLE do Supabase. A chave secret/service_role
// nunca é usada neste projeto (ver seção Segurança do CLAUDE.md).
//
// Variáveis com prefixo NEXT_PUBLIC_ são copiadas para o código do navegador
// no build. Por isso só a chave publishable pode ter esse prefixo: ela é
// pública por natureza, e quem protege os dados é o RLS no banco.
//
// O acesso precisa ser literal (process.env.NEXT_PUBLIC_...) para o Next.js
// conseguir fazer essa cópia; process.env[nome] não funcionaria no navegador.
export function lerConfigSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !chave) {
    // A mensagem cita só os NOMES das variáveis, nunca os valores.
    throw new Error(
      "Configuração do Supabase ausente: preencha NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY no .env.local",
    );
  }

  return { url, chave };
}
