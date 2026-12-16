// Regra do telefone (ver "Regras de negócio" no CLAUDE.md):
// aceitamos qualquer forma de digitar e guardamos só os dígitos, com DDD.
// 10 dígitos = fixo, 11 dígitos = celular.
// DDD de 11 a 99 (não existe DDD começando com 0, nem o 10), e celular
// sempre com 9 logo depois do DDD. A mesma regra está num CHECK do banco.
const FORMATO = /^(1[1-9]|[2-9][0-9])(9[0-9]{8}|[0-9]{8})$/;

export type ResultadoTelefone = { ok: true; digitos: string | null } | { ok: false };

export function normalizarTelefone(texto: string): ResultadoTelefone {
  // Nada digitado: o telefone é opcional e vai para o banco como null.
  if (texto.trim() === "") return { ok: true, digitos: null };

  // \D = "qualquer caractere que NÃO é dígito"; o g troca todos de uma vez.
  const digitos = texto.replace(/\D/g, "");
  // FORMATO, por partes: DDD (11–99), depois 9 + 8 dígitos (celular) ou
  // 8 dígitos quaisquer (fixo). O ^ e o $ exigem que seja o número inteiro.
  if (FORMATO.test(digitos)) return { ok: true, digitos };

  return { ok: false };
}

export function formatarTelefone(digitos: string): string {
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  // Não deveria acontecer (o banco só aceita 10 ou 11 dígitos), mas se
  // acontecer, mostramos o valor cru em vez de quebrar a página.
  return digitos;
}
