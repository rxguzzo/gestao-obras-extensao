// Formato de um UUID (ex.: 3f2a9c1e-...). Conferimos antes de consultar o
// banco, para um endereço como /clientes/abc/editar não virar erro do Postgres.
// Fica num arquivo próprio (sem Supabase nem Next.js) para poder ser usado
// pelas funções de validação e testado com o Vitest.
const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: string): boolean {
  return FORMATO_UUID.test(valor);
}
