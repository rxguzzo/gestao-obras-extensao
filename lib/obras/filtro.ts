// Busca e filtros da lista de obras (Tarefa 6a). Funções PURAS: a página lê
// as obras do banco, calcula a situação de cada uma (situacaoDaObra, da 5a)
// e só então filtra aqui, EM MEMÓRIA. O texto da busca nunca entra numa
// consulta ao banco.
//
// O estado fica na URL (?q=...&situacao=...) para os cards do Início
// poderem abrir a lista já filtrada.
// Import relativo porque o Vitest não conhece o atalho "@/".

import type { Etapa } from "./etapas";
import type { TipoSituacao } from "./situacao";

// Ordem dos botões de filtro na tela. "em-andamento" é o padrão.
export const SITUACOES_FILTRO = ["em-andamento", "atrasadas", "em-risco", "no-prazo", "concluidas"] as const;
export type FiltroSituacao = (typeof SITUACOES_FILTRO)[number];

export const ROTULO_FILTRO: Record<FiltroSituacao, string> = {
  "em-andamento": "Em andamento",
  atrasadas: "Atrasadas",
  "em-risco": "Em risco",
  "no-prazo": "No prazo",
  concluidas: "Concluídas",
};

export type Filtro = { q: string; situacao: FiltroSituacao };

// Busca maior que isso é cortada (o resto é ignorado): ninguém digita um
// nome ou endereço com mais de 100 letras, e um texto gigante na URL não
// deve virar trabalho para o servidor.
export const LIMITE_BUSCA = 100;

const PADRAO: FiltroSituacao = "em-andamento";

// O que a obra precisa ter para ser filtrada. tipoSituacao vem de
// situacaoDaObra (a regra fica lá; aqui só comparamos o resultado).
export type ObraFiltravel = {
  clienteId: string;
  nomeCliente: string;
  endereco: string;
  etapa: Etapa;
  tipoSituacao: TipoSituacao;
};

// Na URL, um parâmetro pode vir repetido (?q=a&q=b) e o Next.js entrega
// uma lista: ficamos com o primeiro.
type Parametro = string | string[] | undefined;
const primeiro = (valor: Parametro) => (Array.isArray(valor) ? valor[0] : valor) ?? "";

// Texto da busca, como vem da URL: o primeiro valor, sem espaços nas pontas
// e cortado no limite. Usado pela lista de obras e pela de clientes.
export function lerTextoBusca(valor: Parametro): string {
  return primeiro(valor).trim().slice(0, LIMITE_BUSCA);
}

export function lerFiltro(params: { q?: Parametro; situacao?: Parametro }): Filtro {
  const situacao = primeiro(params.situacao);
  return {
    q: lerTextoBusca(params.q),
    // includes numa lista fixa (e não "situacao in objeto"): um valor como
    // "constructor" não pode passar por situação válida.
    situacao: (SITUACOES_FILTRO as readonly string[]).includes(situacao) ? (situacao as FiltroSituacao) : PADRAO,
  };
}

// "Conceição" → "conceicao". O NFD separa a letra do acento ("ç" vira
// "c" + cedilha) e o \p{M} remove as marcas, ficando só as letras.
export function normalizarBusca(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

// "Palmeiras, 220" → ["palmeiras", "220"]. Separa por tudo o que não é
// letra nem número (espaços e pontuação): \p{L} = qualquer letra, \p{N} =
// qualquer número. Normaliza antes, para "Conceição" virar "conceicao".
export function palavrasDaBusca(texto: string): string[] {
  return normalizarBusca(texto)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((palavra) => palavra !== "");
}

// Obras entregues em Instalação (entregue_*) só aparecem em "Em andamento":
// não estão atrasadas, nem em risco, nem "no prazo" no sentido da 5a.
function pertence(obra: ObraFiltravel, situacao: FiltroSituacao): boolean {
  switch (situacao) {
    case "em-andamento":
      return obra.etapa !== "concluida";
    case "concluidas":
      return obra.etapa === "concluida";
    case "atrasadas":
      return obra.tipoSituacao === "atrasada";
    case "em-risco":
      return obra.tipoSituacao === "em_risco";
    case "no-prazo":
      return obra.tipoSituacao === "no_prazo";
  }
}

// Devolve as obras do filtro escolhido e a contagem de CADA filtro (para os
// botões), já considerando a busca: o número no botão é o que a pessoa vai
// ver ao clicar nele.
export function filtrarObras<T extends ObraFiltravel>(
  obras: T[],
  filtro: Filtro,
): { obras: T[]; contagens: Record<FiltroSituacao, number> } {
  // Busca por PALAVRAS: cada palavra digitada precisa aparecer no nome do
  // cliente OU no endereço, em qualquer ordem ("palmeiras 220" acha
  // "Rua das Palmeiras, 220", mesmo com a vírgula no meio).
  const palavras = palavrasDaBusca(filtro.q);
  const encontradas =
    palavras.length > 0
      ? obras.filter((obra) => {
          const nome = normalizarBusca(obra.nomeCliente);
          const endereco = normalizarBusca(obra.endereco);
          return palavras.every((palavra) => nome.includes(palavra) || endereco.includes(palavra));
        })
      : obras;

  const contagens = Object.fromEntries(
    SITUACOES_FILTRO.map((situacao) => [situacao, encontradas.filter((obra) => pertence(obra, situacao)).length]),
  ) as Record<FiltroSituacao, number>;

  return { obras: encontradas.filter((obra) => pertence(obra, filtro.situacao)), contagens };
}

export type GrupoCliente<T> = { clienteId: string; nomeCliente: string; obras: T[] };

// Um grupo por cliente, em ordem alfabética (localeCompare pt-BR: "Álvaro"
// vem antes de "beatriz"). Agrupa pelo id, não pelo nome: dois clientes com
// o mesmo nome continuam separados. Dentro do grupo, as obras mantêm a
// ordem em que vieram (mais recentes primeiro).
// A lista /obras passa as obras já ordenadas por ordenarAtrasadasPrimeiro,
// e essa ordem se mantém dentro de cada grupo.
export function agruparPorCliente<T extends Pick<ObraFiltravel, "clienteId" | "nomeCliente">>(
  obras: T[],
): GrupoCliente<T>[] {
  const grupos = new Map<string, GrupoCliente<T>>();
  for (const obra of obras) {
    const grupo = grupos.get(obra.clienteId);
    if (grupo) grupo.obras.push(obra);
    else grupos.set(obra.clienteId, { clienteId: obra.clienteId, nomeCliente: obra.nomeCliente, obras: [obra] });
  }
  return [...grupos.values()].sort((a, b) => a.nomeCliente.localeCompare(b.nomeCliente, "pt-BR"));
}

type OrdenavelPorAtraso = { tipoSituacao: TipoSituacao; dataEntrega: string | null };

// Ordem dentro do grupo (a mesma ideia das "Obras atrasadas" do Início):
// 1) atrasadas com a entrega do contrato vencida (contrato mais antigo no
//    topo); 2) as outras atrasadas; 3) o resto. Nos grupos 2 e 3 a ordem de
//    chegada (mais recentes primeiro) é mantida: o sort do JS é estável.
// "Vencida" = atrasada e entrega < hoje (no próprio dia ainda não).
export function ordenarAtrasadasPrimeiro<T extends OrdenavelPorAtraso>(obras: T[], hoje: string): T[] {
  const vencida = (o: T) => o.tipoSituacao === "atrasada" && o.dataEntrega !== null && o.dataEntrega < hoje;
  const nivel = (o: T) => (vencida(o) ? 0 : o.tipoSituacao === "atrasada" ? 1 : 2);
  return [...obras].sort((a, b) => {
    const diferenca = nivel(a) - nivel(b);
    if (diferenca !== 0) return diferenca;
    if (nivel(a) === 0) return a.dataEntrega! < b.dataEntrega! ? -1 : a.dataEntrega! > b.dataEntrega! ? 1 : 0;
    return 0;
  });
}

// Endereço da lista com o filtro. O padrão (em andamento, sem busca) fica
// fora da URL, para o link do menu e o do filtro serem o mesmo "/obras".
export function hrefObras(filtro: Filtro): string {
  const params = new URLSearchParams();
  if (filtro.q) params.set("q", filtro.q);
  if (filtro.situacao !== PADRAO) params.set("situacao", filtro.situacao);
  const texto = params.toString();
  return texto ? `/obras?${texto}` : "/obras";
}
