import { lerFiltro, lerTextoBusca } from "./obras/filtro";

// Seções do sistema, num lugar só: o menu (lateral e do celular) e o
// caminho da barra do topo ("Gestão de Obras / Obras") usam a mesma lista.
// Ordem do DESIGN.md: Obras antes de Clientes (mais usada); Materiais por
// último (cadastro de apoio). Os itens "Em breve" (bloqueados, sem rota)
// ficam numa lista à parte, EM_BREVE, sempre depois das seções.

export type Secao = { href: string; rotulo: string };

export const SECOES = [
  { href: "/", rotulo: "Início" },
  { href: "/obras", rotulo: "Obras" },
  { href: "/clientes", rotulo: "Clientes" },
  { href: "/materiais", rotulo: "Materiais" },
  // Etapa 5: o Financeiro saiu do "Em breve" e virou seção (fica antes dos
  // itens bloqueados, que vêm sempre por último).
  { href: "/financeiro", rotulo: "Financeiro" },
  // Etapa 4: a Agenda da semana (só visualização) também saiu do "Em breve".
  { href: "/agenda", rotulo: "Agenda" },
] as const satisfies readonly Secao[];

// Itens que aparecem no menu para os sócios saberem que vêm aí, mas ainda
// não existem (versão 2): bloqueados, sem link e sem rota. A ordem aqui é a
// ordem no menu, depois de Materiais.
export const EM_BREVE = ["Indicadores"] as const;
export type ItemEmBreve = (typeof EM_BREVE)[number];

// "/" só vale na página inicial; as outras também nas subpáginas
// (/obras/nova e /obras/123/editar são "Obras"). Compara com a "/" no fim
// para /obrasx não passar por /obras.
export function ehDaSecao(caminho: string, href: string): boolean {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

// Página fora das seções, com link no rodapé do menu (acima do e-mail).
// Não entra na lista principal, mas aparece no caminho da barra do topo.
export const EXPORTAR = { href: "/exportar", rotulo: "Exportar dados" } as const satisfies Secao;

export function secaoAtual(caminho: string): Secao | null {
  return [...SECOES, EXPORTAR].find((secao) => ehDaSecao(caminho, secao.href)) ?? null;
}

// ---------------------------------------------------------------------------
// Menu lateral (desktop) e barra de abas (celular), 15/12/2026.
// Um item do menu é uma seção (link) ou um item "Em breve" (bloqueado).
export type ItemMenu = ({ tipo: "secao" } & Secao) | { tipo: "em_breve"; rotulo: ItemEmBreve };

const secao = (href: (typeof SECOES)[number]["href"]): ItemMenu => {
  const encontrada = SECOES.find((s) => s.href === href)!;
  return { tipo: "secao", href: encontrada.href, rotulo: encontrada.rotulo };
};
const INDICADORES: ItemMenu = { tipo: "em_breve", rotulo: "Indicadores" };

// Menu lateral: o grupo do dia a dia (com o Indicadores "Em breve" entre a
// Agenda e o Financeiro), um separador e o grupo dos cadastros de apoio.
export const MENU_PRINCIPAL: readonly ItemMenu[] = [secao("/"), secao("/obras"), secao("/agenda"), INDICADORES, secao("/financeiro")];
export const MENU_APOIO: readonly ItemMenu[] = [secao("/materiais"), secao("/clientes")];

// Celular: 4 abas fixas embaixo + "Mais" (um painel com o resto).
export const ABAS_CELULAR: readonly Secao[] = (["/", "/obras", "/agenda", "/financeiro"] as const).map((href) => {
  const { rotulo } = SECOES.find((s) => s.href === href)!;
  return { href, rotulo };
});
export const ITENS_MAIS: readonly ItemMenu[] = [
  INDICADORES,
  secao("/clientes"),
  secao("/materiais"),
  { tipo: "secao", ...EXPORTAR },
];

// Qual aba fica acesa: a da seção (também nas subpáginas); "mais" quando a
// página está dentro do painel Mais (Clientes, Materiais, Exportar dados).
export function abaAtiva(caminho: string): string | "mais" | null {
  const aba = ABAS_CELULAR.find((item) => ehDaSecao(caminho, item.href));
  if (aba) return aba.href;
  return ITENS_MAIS.some((item) => item.tipo === "secao" && ehDaSecao(caminho, item.href)) ? "mais" : null;
}

// Círculo da conta: as iniciais do nome (primeira e última palavra:
// "Ana Lúcia de Prado" → "AP"); sem nome, a primeira letra do e-mail.
// O nome vem do user_metadata (só exibição; ver lib/auth/saudacao.ts).
export function iniciais(nome: string | null, email: string): string {
  const primeira = (texto: string) => (Array.from(texto.normalize("NFC"))[0] ?? "").toLocaleUpperCase("pt-BR");
  const palavras = (nome ?? "").trim().split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return primeira(email.trim()) || "?";
  if (palavras.length === 1) return primeira(palavras[0]);
  return primeira(palavras[0]) + primeira(palavras[palavras.length - 1]);
}

// Menu lateral recolhido: a escolha fica no localStorage (chave abaixo) como
// "1". Qualquer outro valor (ou nenhum) = aberto.
export const CHAVE_MENU_RECOLHIDO = "gestao-obras:menu-recolhido";
export function lerMenuRecolhido(valor: string | null): boolean {
  return valor === "1";
}

// Ações das páginas de lista: o que a busca procura e o botão de criar.
// No celular, viram os ícones do cabeçalho (🔍 e ＋); no desktop, a busca
// fica na barra branca do topo (e o botão de criar, na própria página).
// Nas subpáginas (formulários, ficha da obra), nenhuma ação.
//
// Compara o caminho EXATO (só tira a barra do fim). Por isso não usa o
// ehDaSecao, que de propósito também marca as subpáginas (/obras/123 é
// "Obras" no menu).
export type AlvoBusca = "obras" | "clientes";
export type AcoesCabecalho = { busca: AlvoBusca | null; criar: { href: string; rotulo: string } | null };

// Para onde cada busca leva e os textos do campo. O celular e o desktop
// usam os mesmos: o rótulo (aria-label da 🔍) diz o que se busca; o
// placeholder (também o rótulo do campo) diz por onde.
export const BUSCAS: Record<AlvoBusca, { action: string; rotulo: string; placeholder: string }> = {
  obras: { action: "/obras", rotulo: "Buscar obras", placeholder: "Buscar por cliente ou endereço" },
  clientes: { action: "/clientes", rotulo: "Buscar clientes", placeholder: "Buscar por nome ou telefone" },
};

// Nome do grupo de <details> do celular: a busca do cabeçalho e o
// filtro de /obras usam o mesmo name, e o navegador deixa só um aberto.
// Fica aqui (e não num componente) para os três importarem de um lugar neutro.
export const GRUPO_CABECALHO = "cabecalho-celular";

const NOVA_OBRA = { href: "/obras/nova", rotulo: "Nova obra" };

const ACOES: Record<string, AcoesCabecalho> = {
  "/": { busca: "obras", criar: NOVA_OBRA },
  "/obras": { busca: "obras", criar: NOVA_OBRA },
  "/clientes": { busca: "clientes", criar: { href: "/clientes/novo", rotulo: "Novo cliente" } },
  "/materiais": { busca: null, criar: { href: "/materiais/novo", rotulo: "Novo material" } },
};

export function acoesDoCabecalho(caminho: string): AcoesCabecalho {
  // "/obras/" vira "/obras"; o "/" sozinho continua "/".
  const semBarraNoFim = caminho.length > 1 ? caminho.replace(/\/+$/, "") : caminho;
  // Object.hasOwn: um caminho como "/constructor" não pode achar nada do objeto.
  return Object.hasOwn(ACOES, semBarraNoFim) ? ACOES[semBarraNoFim] : { busca: null, criar: null };
}

// O que o campo de busca mostra na página atual (celular e desktop): o alvo
// e, SÓ na página do próprio alvo, o texto já buscado (no Início, o ?q= não
// é uma busca de obras, então o campo vem vazio). Em /obras, o filtro de
// situação vai junto (menos o padrão, que não precisa ir na URL).
// null: a página não tem busca.
export function estadoDaBusca(
  caminho: string,
  params: { q: string | null; situacao: string | null },
): { alvo: AlvoBusca; q: string; situacao: string | null } | null {
  const alvo = acoesDoCabecalho(caminho).busca;
  if (!alvo) return null;
  const naPaginaDoAlvo = caminho.replace(/\/+$/, "") === BUSCAS[alvo].action;
  if (!naPaginaDoAlvo) return { alvo, q: "", situacao: null };
  if (alvo === "clientes") return { alvo, q: lerTextoBusca(params.q ?? ""), situacao: null };
  const filtro = lerFiltro({ q: params.q ?? "", situacao: params.situacao ?? "" });
  return { alvo, q: filtro.q, situacao: filtro.situacao === "em-andamento" ? null : filtro.situacao };
}
