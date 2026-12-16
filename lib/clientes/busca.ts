// Busca da lista de clientes (/clientes?q=...). Função PURA, como a busca de
// obras (lib/obras/filtro.ts): a página carrega a lista que já carregava e
// filtra aqui, EM MEMÓRIA. O texto da busca nunca entra numa consulta ao
// banco. A lista vem completa: listarClientes busca em páginas de 1.000
// (o limite do Supabase; lib/supabase/paginas.ts).
// Import relativo porque o Vitest não conhece o atalho "@/".

import { normalizarBusca, palavrasDaBusca } from "../obras/filtro";

type ClienteBuscavel = { nome: string; telefone: string | null };

// A mesma regra da busca de obras: a busca é separada em PALAVRAS (espaços e
// pontuação separam; sem acento e sem diferença de maiúsculas), e cada
// palavra precisa aparecer no nome OU no telefone, em qualquer ordem.
//
// O telefone fica no banco só com os dígitos ("11995678905"). Como a
// pontuação já separa as palavras, "(11) 99567-8905" vira "11", "99567" e
// "8905", e cada uma é procurada nos dígitos: acha "(11) 99567-8905".
export function filtrarClientes<T extends ClienteBuscavel>(clientes: T[], q: string): T[] {
  const palavras = palavrasDaBusca(q);
  if (palavras.length === 0) return clientes;
  return clientes.filter((cliente) => {
    const nome = normalizarBusca(cliente.nome);
    const telefone = cliente.telefone ?? "";
    return palavras.every((palavra) => nome.includes(palavra) || telefone.includes(palavra));
  });
}
