import Link from "next/link";
import type { ReactNode } from "react";
import { IconeSetaDireita } from "./icones";

// Peças visuais das telas do financeiro (Etapa 5), seguindo os mockups
// aprovados em docs/mockups/etapa5 (DESIGN.md, "Etapa 5 — referência visual
// aprovada"). Só apresentação: os números chegam já calculados (centavos
// formatados) pelas funções puras de lib/financeiro.

// Caixa do ícone dos cards e títulos (fundo bege, traço bronze escuro).
const CAIXA_ICONE = {
  neutro: "bg-bronze-soft text-bronze-strong",
  perigo: "bg-danger/10 text-danger",
  sucesso: "bg-success/10 text-success",
  aviso: "bg-warning/15 text-warning-text",
} as const;
export type Tom = keyof typeof CAIXA_ICONE;

// Cor do valor grande. "neutro" = ink.
const COR_VALOR: Record<Tom, string> = {
  neutro: "text-ink",
  perigo: "text-danger",
  sucesso: "text-success",
  aviso: "text-warning-text",
};

// O valor grande nunca quebra entre o "R$" e o número; o tamanho acompanha a
// largura (os cards ficam estreitos com 4 colunas).
const VALOR_GRANDE = "mt-3 text-[26px] leading-tight font-bold whitespace-nowrap tabular-nums min-[1200px]:text-[clamp(20px,1.8vw,28px)]";

function CaixaIcone({ tom = "neutro", escuro = false, children }: { tom?: Tom; escuro?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-11 shrink-0 items-center justify-center rounded-lg [&_svg]:size-6 ${
        escuro ? "bg-white/10 text-bronze-soft" : CAIXA_ICONE[tom]
      }`}
    >
      {children}
    </span>
  );
}

// Envolve o card num link quando há destino (o card inteiro é clicável, com
// a seta › no canto, como no mockup). Sem destino, é só um bloco.
function Envoltorio({ href, rotulo, className, children }: { href?: string; rotulo?: string; className: string; children: ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link
      href={href}
      aria-label={rotulo}
      className={`${className} group transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze`}
    >
      {children}
      <IconeSetaDireita className="absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted group-hover:text-ink" />
    </Link>
  );
}

// Card de destaque ESCURO com a capa da obra à direita, quando existe (nunca imagem
// gerada por IA). A foto some aos poucos para a esquerda (máscara), para o
// texto ficar sempre sobre o fundo ink.
export function CardDestaque({
  icone,
  titulo,
  explicacao,
  valor,
  href,
  rotuloLink,
  rodape,
  foto,
}: {
  icone: ReactNode;
  titulo: string;
  explicacao: string;
  valor: string;
  href?: string;
  rotuloLink?: string;
  rodape?: ReactNode; // linha embaixo do valor (ex.: "faltam 20 dias")
  // Miniatura da capa da obra (link assinado do Storage; Etapa 4). Sem
  // capa, a foto de sempre (public/).
  foto?: string | null;
}) {
  return (
    <Envoltorio
      href={href}
      rotulo={rotuloLink}
      className="relative flex min-h-36 flex-col overflow-hidden rounded-xl border border-ink bg-ink p-5 pr-12 text-white"
    >
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-[45%] [mask-image:linear-gradient(to_right,transparent,black_70%)]"
      >
        {foto && (
          // <img> e não <Image>: o link assinado vence em 10 minutos e é
          // privado; o otimizador do Next guardaria uma cópia fora do Supabase.
          // Sem capa, fica só o fundo ink liso.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="absolute inset-0 size-full object-cover opacity-60" />
        )}
      </div>
      <div className="relative flex max-w-[75%] items-start gap-3">
        <CaixaIcone escuro>{icone}</CaixaIcone>
        <div className="min-w-0">
          <p className="text-lg font-semibold">{titulo}</p>
          <p className="text-sm text-white/75">{explicacao}</p>
        </div>
      </div>
      <p className={`relative ${VALOR_GRANDE} text-white`}>{valor}</p>
      {rodape && <div className="relative mt-1">{rodape}</div>}
    </Envoltorio>
  );
}

// Card branco de número: ícone, rótulo, explicação curta e o valor grande.
export function CardNumero({
  icone,
  titulo,
  explicacao,
  valor,
  tom = "neutro",
  href,
  rotuloLink,
  rodape,
}: {
  icone: ReactNode;
  titulo: string;
  explicacao: string;
  valor: string;
  tom?: Tom;
  href?: string;
  rotuloLink?: string;
  rodape?: ReactNode;
}) {
  return (
    <Envoltorio
      href={href}
      rotulo={rotuloLink}
      className={`relative flex min-h-36 flex-col rounded-xl border border-line bg-surface p-5 ${href ? "pr-12" : ""}`}
    >
      <div className="flex items-start gap-3">
        <CaixaIcone tom={tom}>{icone}</CaixaIcone>
        <div className="min-w-0">
          <p className="text-lg font-semibold">{titulo}</p>
          <p className="text-sm text-muted">{explicacao}</p>
        </div>
      </div>
      <p className={`${VALOR_GRANDE} ${COR_VALOR[tom]}`}>{valor}</p>
      {rodape}
    </Envoltorio>
  );
}

// Título de seção: ícone, título (h2) e subtítulo; à direita, um resumo
// (ex.: "Total em atraso: R$ X") ou uma ação.
export function TituloSecao({
  id,
  icone,
  titulo,
  subtitulo,
  tom = "neutro",
  direita,
}: {
  id: string;
  icone: ReactNode;
  titulo: string;
  subtitulo: string;
  tom?: Tom;
  direita?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 px-4 pt-5 min-[900px]:flex-row min-[900px]:items-start min-[900px]:justify-between min-[900px]:px-6">
      <div className="flex items-start gap-3">
        <CaixaIcone tom={tom}>{icone}</CaixaIcone>
        <div className="min-w-0">
          <h2 id={id} className="text-xl font-semibold">
            {titulo}
          </h2>
          <p className="text-sm text-muted">{subtitulo}</p>
        </div>
      </div>
      {direita}
    </div>
  );
}

// Pílula de total ao lado do título ("Total em atraso: R$ 186.420,00").
export function PilulaTotal({ rotulo, valor, tom = "neutro" }: { rotulo: string; valor: string; tom?: "neutro" | "perigo" }) {
  return (
    <p
      className={`inline-flex flex-wrap items-baseline gap-x-2 self-start rounded-lg px-3 py-2 text-sm ${
        tom === "perigo" ? "bg-danger/10 text-danger" : "bg-bronze-soft text-ink"
      }`}
    >
      <span>{rotulo}</span>
      <span className="font-bold whitespace-nowrap tabular-nums">{valor}</span>
    </p>
  );
}

// Selo com bolinha + texto (nunca só cor), em pílula com fundo claro.
const SELO: Record<Tom | "apagado", { fundo: string; bolinha: string }> = {
  neutro: { fundo: "bg-bronze-soft text-ink", bolinha: "bg-bronze" },
  perigo: { fundo: "bg-danger/10 text-danger", bolinha: "bg-danger" },
  sucesso: { fundo: "bg-success/10 text-success", bolinha: "bg-success" },
  aviso: { fundo: "bg-warning/15 text-warning-text", bolinha: "bg-warning" },
  apagado: { fundo: "bg-bg text-muted", bolinha: "bg-muted" },
};

export function Selo({ tom, children }: { tom: Tom | "apagado"; children: ReactNode }) {
  const estilo = SELO[tom];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${estilo.fundo}`}>
      <span className={`size-2 shrink-0 rounded-full ${estilo.bolinha}`} aria-hidden="true" />
      {children}
    </span>
  );
}

// Tabela que vira lista de cartões no celular (< 900px): o cabeçalho fica só
// para o leitor de tela, cada linha vira um bloco e cada célula mostra o
// próprio rótulo antes do valor (data-rotulo). No desktop, tabela comum com
// o cabeçalho bege do mockup. Dinheiro sempre alinhado à direita.
export const TABELA = {
  tabela: "w-full border-collapse text-sm",
  cabecalho: "max-[899px]:sr-only",
  th: "bg-bronze-soft px-3 py-2.5 text-left font-semibold text-ink first:pl-4 last:pr-4 min-[900px]:first:pl-6 min-[900px]:last:pr-6",
  thDinheiro: "text-right",
  linha:
    "border-b border-line last:border-b-0 max-[899px]:grid max-[899px]:grid-cols-2 max-[899px]:gap-x-3 max-[899px]:gap-y-1 max-[899px]:px-4 max-[899px]:py-3",
  td: "px-3 py-2.5 align-middle first:pl-4 last:pr-4 min-[900px]:first:pl-6 min-[900px]:last:pr-6 max-[899px]:p-0 max-[899px]:first:pl-0 max-[899px]:last:pr-0 max-[899px]:before:block max-[899px]:before:text-xs max-[899px]:before:text-muted max-[899px]:before:content-[attr(data-rotulo)]",
  // Célula que ocupa a linha toda no celular (ex.: as ações).
  tdCheia: "max-[899px]:col-span-2 max-[899px]:before:hidden",
  dinheiro: "text-right whitespace-nowrap tabular-nums font-semibold max-[899px]:text-left",
} as const;

// "Ver obra ›" no fim da linha: botão discreto com alvo de 44px.
export function LinkVer({ href, children, rotulo }: { href: string; children: ReactNode; rotulo: string }) {
  return (
    <Link
      href={href}
      aria-label={rotulo}
      className="inline-flex h-11 items-center gap-1 rounded-lg bg-bronze-soft px-3 text-sm font-semibold whitespace-nowrap text-ink transition-colors duration-150 hover:bg-bronze-soft-escuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
    >
      {children}
      <IconeSetaDireita className="size-4" />
    </Link>
  );
}
