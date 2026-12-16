import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AcoesCelular } from "@/components/acoes-celular";
import { AlternarMenu } from "@/components/alternar-menu";
import { AtualizarAoVoltar } from "@/components/atualizar-ao-voltar";
import { BarraAbas } from "@/components/barra-abas";
import { BarraTopo } from "@/components/barra-topo";
import {
  IconeAgenda,
  IconeBaixar,
  IconeCadeado,
  IconeClientes,
  IconeFinanceiro,
  IconeIndicadores,
  IconeInicio,
  IconeMateriais,
  IconeObras,
} from "@/components/icones";
import { LinkNavegacao } from "@/components/link-navegacao";
import { MenuConta } from "@/components/menu-conta";
import { obterUsuario } from "@/lib/auth/usuario";
import {
  CHAVE_MENU_RECOLHIDO,
  EXPORTAR,
  iniciais,
  MENU_APOIO,
  MENU_PRINCIPAL,
  SECOES,
  type ItemEmBreve as RotuloEmBreve,
  type ItemMenu,
} from "@/lib/navegacao";
import { contarObrasEmAndamento } from "@/lib/obras/dados";

// Layout das telas de trabalho (tudo que exige login). O nome da pasta entre
// parênteses, "(sistema)", é um "grupo de rotas": organiza os arquivos sem
// aparecer na URL. O /login fica fora do grupo e por isso não tem menu.
//
// Moldura (navegação nova de 15/12/2026; DESIGN.md, "Moldura e menu"):
// - desktop (≥ 900px): menu lateral escuro com foto de fundo, recolhível
//   (só ícones), e o conteúdo à direita com a barra branca do topo (caminho,
//   busca, botão de criar, sino "Em breve" e a conta);
// - celular: cabeçalho escuro com foto (logo, ações da página e a conta) e a
//   barra de abas fixa embaixo (Início, Obras, Agenda, Financeiro e Mais).
// O que é fixo é pré-montado; só o que depende da sessão ou do banco (a
// conta e a contagem de obras) fica dentro de <Suspense>.

const ICONES: Record<(typeof SECOES)[number]["href"], ReactNode> = {
  "/": <IconeInicio />,
  "/obras": <IconeObras />,
  "/clientes": <IconeClientes />,
  "/materiais": <IconeMateriais />,
  "/financeiro": <IconeFinanceiro />,
  "/agenda": <IconeAgenda />,
};

const ICONES_EM_BREVE: Record<RotuloEmBreve, ReactNode> = {
  Indicadores: <IconeIndicadores className="size-5" />,
};

// No lugar de um logo, o nome do sistema em texto, no estilo do título.
function NomeDoSistema({ className = "" }: { className?: string }) {
  return <span className={`text-lg leading-tight font-bold whitespace-nowrap text-white ${className}`}>Gestão de Obras</span>;
}

// Menu lateral e cabeçalho do celular: fundo ink liso (sem foto).

// Antes da primeira pintura: lê a escolha do menu recolhido e marca o <html>
// (ver components/alternar-menu.tsx). try/catch: localStorage bloqueado não
// pode quebrar a página. O <html> tem suppressHydrationWarning por isso.
const SCRIPT_MENU = `try{if(localStorage.getItem(${JSON.stringify(CHAVE_MENU_RECOLHIDO)})==="1")document.documentElement.dataset.menu="recolhido"}catch(e){}`;

export default function LayoutSistema({ children }: LayoutProps<"/">) {
  return (
    <div className="flex w-full flex-1">
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_MENU }} />
      {/* Skip link: o primeiro item do Tab. Escondido até receber o foco;
          leva direto ao conteúdo, sem passar pelo menu e pela barra do topo. */}
      <a
        href="#conteudo"
        className="sr-only rounded-lg bg-ink px-4 py-3 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:outline-2 focus:outline-offset-2 focus:outline-bronze"
      >
        Pular para o conteúdo
      </a>
      {/* sticky + h-dvh: o menu fica parado enquanto o conteúdo rola. Compacto
          (itens de 36px) para caber sem rolar num notebook de 1366×768 com
          zoom de 125% (~614px úteis); numa janela ainda mais baixa, rola por
          dentro e os itens não encolhem. isolate: a foto (z-0) e o degradê
          ficam atrás dos itens (z-10) sem vazar para o resto da página. */}
      <aside
        id="menu-lateral"
        className="sticky top-0 isolate hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto overscroll-contain bg-ink [scrollbar-color:rgb(255_255_255/0.25)_transparent] [scrollbar-width:thin] px-3 py-4 transition-[width] duration-150 min-[900px]:flex recolhido:w-[4.5rem] recolhido:px-2 [&>*]:shrink-0"
      >
        <div className="relative z-10 mb-5 flex items-center justify-between gap-2 pl-3 recolhido:justify-center recolhido:pl-0">
          <Link href="/" aria-label="Início" className="recolhido:hidden">
            <NomeDoSistema />
          </Link>
          <AlternarMenu />
        </div>
        <nav aria-label="Principal" className="relative z-10 flex flex-col gap-0.5">
          <ItensDoMenu itens={MENU_PRINCIPAL} />
          {/* Separador entre o dia a dia e os cadastros de apoio. */}
          <hr className="mx-3 my-2 border-white/15 recolhido:mx-1" />
          <ItensDoMenu itens={MENU_APOIO} />
        </nav>
        {/* Rodapé: só o "Exportar dados" (o e-mail e o "Sair" foram para o
            menu da conta, no topo). Fundo ink quase opaco: legível sobre a foto. */}
        <div className="relative z-10 mt-auto border-t border-white/15 pt-3">
          <LinkNavegacao href={EXPORTAR.href} variante="lateral" icone={<IconeBaixar />} titulo={EXPORTAR.rotulo}>
            {EXPORTAR.rotulo}
          </LinkNavegacao>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Celular (< 900px). relative: os painéis da busca e do filtro se
            posicionam a partir daqui. isolate: a foto fica atrás do conteúdo. */}
        <header className="relative isolate overflow-visible bg-ink min-[900px]:hidden">
          <div className="flex h-16 items-center justify-between gap-3 px-4">
            <Link href="/" aria-label="Início" className="shrink-0">
              <NomeDoSistema />
            </Link>
            {/* À direita: 🔍 e ＋ (conforme a seção) e a conta. As ações leem
                o endereço e o ?q=, que só existem no acesso: ficam num <Suspense>. */}
            <div className="flex items-center gap-1.5">
              <Suspense fallback={null}>
                <AcoesCelular />
              </Suspense>
              <Suspense fallback={<span className="size-11" />}>
                <Conta escuro />
              </Suspense>
            </div>
          </div>
        </header>

        <BarraTopo
          conta={
            <Suspense fallback={<span className="size-11" />}>
              <Conta />
            </Suspense>
          }
        />
        {/* Destino do skip link. tabIndex={-1}: recebe o foco ao pular (o
            próximo Tab segue a partir daqui) sem entrar na ordem do Tab.
            No celular, um respiro embaixo do tamanho da barra de abas (64px
            + a área do gesto do iPhone): o fim da página nunca fica atrás dela. */}
        <div
          id="conteudo"
          tabIndex={-1}
          className="flex min-w-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] outline-none min-[900px]:pb-0"
        >
          {children}
        </div>
        <BarraAbas />
        {/* Os dois sócios ao mesmo tempo: ao voltar para a aba, os dados da
            página são lidos de novo (ver components/atualizar-ao-voltar.tsx). */}
        <AtualizarAoVoltar />
      </div>
    </div>
  );
}

// Itens de um grupo do menu lateral: as seções (links) e o item "Em breve"
// (Indicadores), bloqueado.
function ItensDoMenu({ itens }: { itens: readonly ItemMenu[] }) {
  return (
    <>
      {itens.map((item) =>
        item.tipo === "secao" ? (
          <LinkNavegacao
            key={item.href}
            href={item.href}
            variante="lateral"
            titulo={item.rotulo}
            icone={ICONES[item.href as keyof typeof ICONES]}
            extra={
              item.href === "/obras" ? (
                <Suspense fallback={null}>
                  <ContagemObras />
                </Suspense>
              ) : null
            }
          >
            {item.rotulo}
          </LinkNavegacao>
        ) : (
          <ItemEmBreve key={item.rotulo} rotulo={item.rotulo} />
        ),
      )}
    </>
  );
}

// Número de obras em andamento ao lado de "Obras". O texto escondido faz o
// leitor de tela dizer "Obras, 12 em andamento" em vez de só "Obras 12".
async function ContagemObras() {
  const total = await contarObrasEmAndamento();
  if (total === null) return null;
  return (
    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
      {total}
      <span className="sr-only"> em andamento</span>
    </span>
  );
}

// Indicadores ainda não existe: aparece para os sócios saberem que vem aí,
// mas NÃO é link (não existe a rota). role="link" + aria-disabled: o leitor
// de tela anuncia "link, indisponível". O "Em breve" diz em texto, não só
// pela cor apagada. Recolhido: só o ícone, com o nome e o "Em breve" no
// title e para o leitor de tela.
function ItemEmBreve({ rotulo }: { rotulo: RotuloEmBreve }) {
  return (
    <span
      role="link"
      aria-disabled="true"
      title={`${rotulo} (em breve)`}
      className="flex min-h-9 cursor-not-allowed items-center gap-3 rounded-lg border-l-2 border-transparent px-3 text-sm text-white/50 recolhido:justify-center recolhido:px-0 [&_svg]:shrink-0"
    >
      {ICONES_EM_BREVE[rotulo]}
      {/* min-w-0 + truncate: rede de segurança; se faltar espaço, o nome
          encolhe (com "…") e nada passa da borda do item. */}
      <span className="min-w-0 flex-1 truncate recolhido:sr-only">{rotulo}</span>
      <span className="flex shrink-0 items-center gap-1 text-[11px] recolhido:sr-only">
        <IconeCadeado className="size-3" />
        Em breve
      </span>
    </span>
  );
}

// A conta (círculo com as iniciais e o menu com o e-mail e o "Sair"), no topo
// do desktop e no cabeçalho do celular. obterUsuario usa cache(): a sessão é
// consultada uma vez só por requisição.
async function Conta({ escuro = false }: { escuro?: boolean }) {
  const { email, nome } = await obterUsuario();
  return <MenuConta nome={nome} email={email} iniciais={iniciais(nome, email)} escuro={escuro} />;
}
