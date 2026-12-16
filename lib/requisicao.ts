import { headers } from "next/headers";

// Nome do cabeçalho que carrega o ID único de cada requisição.
// Quem cria o ID é o proxy.ts; aqui só lemos o valor.
export const CABECALHO_REQUEST_ID = "x-request-id";

// Usado dentro de server actions e Server Components, que não recebem o
// objeto `request` diretamente: o Next.js expõe os cabeçalhos via headers().
export async function obterRequestId(): Promise<string> {
  const cabecalhos = await headers();
  return cabecalhos.get(CABECALHO_REQUEST_ID) ?? "sem-request-id";
}

// Milissegundos desde `inicio` (obtido com performance.now()), arredondado.
export function msDesde(inicio: number): number {
  return Math.round(performance.now() - inicio);
}
