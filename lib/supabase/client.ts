import { createBrowserClient } from "@supabase/ssr";
import { lerConfigSupabase } from "./config";

// Cliente do Supabase para componentes que rodam no NAVEGADOR ("use client").
// Ainda não é usado: o login acontece no servidor (server action). Vai servir
// quando alguma tela precisar falar com o Supabase direto do navegador.
export function criarClienteNavegador() {
  const { url, chave } = lerConfigSupabase();
  return createBrowserClient(url, chave);
}
