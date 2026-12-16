import Link from "next/link";
import type { ReactNode } from "react";
import {
  IconeAgenda,
  IconeAlerta,
  IconeCaixa,
  IconeCheck,
  IconeChevronDireita,
  IconeChevronEsquerda,
  IconeContramarco,
  IconeEntrega,
  IconeLista,
  IconeLocal,
  IconeMedicao,
  IconeMoedas,
  IconeProducao,
} from "@/components/icones";
import {
  ROTULO_ESTADO_EVENTO,
  ROTULO_TIPO,
  TIPOS_DE_EVENTO,
  type DiaDaAgenda,
  type EstadoEvento,
  type EventoAgenda,
  type TipoEvento,
} from "@/lib/agenda/eventos";
import {
  ancoraDoDia,
  hrefAgenda,
  hrefMaisDoDia,
  limitarEventosDoDia,
  rotuloCabecalhoDia,
  rotuloDiaDaLista,
  rotuloIntervalo,
  textoMais,
  textoQuantidade,
  type Visao,
} from "@/lib/agenda/semana";
import { somarDias } from "@/lib/compras/datas";

// Partes da Agenda da semana (DESIGN.md, "Agenda"). Tudo do servidor, sem
// JavaScript no navegador: a navegação, a alternância Semana/Lista e o
// filtro de parcelas são LINKS (estado na URL), e funcionam no F5 e no voltar.

type Props = {
  dias: DiaDaAgenda[];
  total: number;
  hoje: string;
  segunda: string;
  semanaAtual: string;
  visao: Visao | null;
  parcelas: boolean;
};

// Ícone de cada tipo. As datas da obra em tom neutro (ink sobre bg) e o que
// envolve material ou dinheiro em bronze: o tipo se distingue pelo ícone e
// pelo texto, nunca só pela cor. Verde e vermelho ficam só para os estados.
const ICONE_DO_TIPO: Record<TipoEvento, ReactNode> = {
  contramarco: <IconeContramarco />,
  medicao: <IconeMedicao />,
  producao: <IconeProducao />,
  entrega: <IconeEntrega />,
  chegada: <IconeCaixa />,
  parcela: <IconeMoedas />,
};
const TOM_DO_TIPO: Record<TipoEvento, string> = {
  contramarco: "bg-bg text-ink",
  medicao: "bg-bg text-ink",
  producao: "bg-bg text-ink",
  entrega: "bg-bg text-ink",
  chegada: "bg-bronze-soft text-bronze-strong",
  parcela: "bg-bronze-soft text-bronze-strong",
};

export function ConteudoAgenda({ dias, total, hoje, segunda, semanaAtual, visao, parcelas }: Props) {
  // Link para outra semana mantendo a visão e o filtro. A semana atual vai
  // sem ?semana= (o link continua certo amanhã).
  const linkSemana = (data: string) => hrefAgenda({ semana: data === semanaAtual ? null : data, visao, parcelas });
  const semanaDoLink = segunda === semanaAtual ? null : segunda;

  return (
    <>
      {/* Celular: setas e intervalo numa linha; "Esta semana" e Semana/Lista
          na de baixo. Computador (≥ 900px): tudo numa linha só, como no mockup. */}
      <div className="mt-6 flex flex-col gap-3 min-[900px]:flex-row min-[900px]:items-center">
        <nav aria-label="Semanas" className="flex items-center gap-2">
          <BotaoSeta href={linkSemana(somarDias(segunda, -7))} rotulo="Semana anterior">
            <IconeChevronEsquerda />
          </BotaoSeta>
          {/* O intervalo é o título da semana (o h2 da página). */}
          <h2 className="flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-center text-sm font-semibold min-[600px]:text-base min-[900px]:flex-none min-[900px]:px-4">
            <IconeAgenda className="size-5 shrink-0 text-bronze-strong" />
            {rotuloIntervalo(segunda)}
          </h2>
          <BotaoSeta href={linkSemana(somarDias(segunda, 7))} rotulo="Próxima semana">
            <IconeChevronDireita />
          </BotaoSeta>
        </nav>

        <div className="flex items-center justify-between gap-3 min-[900px]:flex-1">
          <Link
            href={linkSemana(semanaAtual)}
            aria-current={segunda === semanaAtual ? "page" : undefined}
            className="inline-flex h-11 shrink-0 items-center rounded-full bg-bronze-soft px-4 text-sm font-semibold text-bronze-strong transition-colors duration-150 hover:bg-bronze-soft-escuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
          >
            Esta semana
          </Link>

          {/* Alternância Semana | Lista. Sem ?visao, o padrão muda com a tela
              (Semana no computador, Lista no celular): cada versão do controle
              só aparece na tela em que é a certa (a outra fica display:none). */}
          {visao ? (
            <Alternancia ativa={visao} semana={semanaDoLink} parcelas={parcelas} />
          ) : (
            <>
              <div className="min-[900px]:hidden">
                <Alternancia ativa="lista" semana={semanaDoLink} parcelas={parcelas} />
              </div>
              <div className="hidden min-[900px]:block">
                <Alternancia ativa="semana" semana={semanaDoLink} parcelas={parcelas} />
              </div>
            </>
          )}
        </div>
      </div>

      <Legenda parcelas={parcelas} semana={semanaDoLink} visao={visao} />

      {total === 0 && (
        <p className="mt-6 rounded-xl border border-line bg-surface p-4 text-muted">
          Nenhum compromisso nesta semana{parcelas ? "" : " (as parcelas estão desligadas)"}.
        </p>
      )}

      {/* As duas visões vêm no HTML só quando a pessoa não escolheu uma: a que
          não vale para o tamanho da tela fica com display:none (hidden), então
          o leitor de tela e o Tab não passam pelos mesmos eventos duas vezes. */}
      {visao === "semana" && <VisaoSemana dias={dias} hoje={hoje} semana={semanaDoLink} parcelas={parcelas} />}
      {visao === "lista" && <VisaoLista dias={dias} hoje={hoje} />}
      {visao === null && (
        <>
          <div data-visao="semana" className="hidden min-[900px]:block">
            <VisaoSemana dias={dias} hoje={hoje} semana={semanaDoLink} parcelas={parcelas} />
          </div>
          <div data-visao="lista" className="min-[900px]:hidden">
            <VisaoLista dias={dias} hoje={hoje} />
          </div>
        </>
      )}
    </>
  );
}

function BotaoSeta({ href, rotulo, children }: { href: string; rotulo: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={rotulo}
      title={rotulo}
      className="inline-flex size-11 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors duration-150 hover:bg-bronze-soft-escuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze [&_svg]:size-5"
    >
      {children}
    </Link>
  );
}

function Alternancia({ ativa, semana, parcelas }: { ativa: Visao; semana: string | null; parcelas: boolean }) {
  const opcoes: { visao: Visao; rotulo: string; icone: ReactNode }[] = [
    { visao: "semana", rotulo: "Semana", icone: <IconeAgenda /> },
    { visao: "lista", rotulo: "Lista", icone: <IconeLista /> },
  ];
  return (
    <nav aria-label="Visualização" className="inline-flex rounded-xl border border-line bg-surface p-1">
      {opcoes.map((opcao) => {
        const marcada = opcao.visao === ativa;
        return (
          <Link
            key={opcao.visao}
            href={hrefAgenda({ semana, visao: opcao.visao, parcelas })}
            aria-current={marcada ? "page" : undefined}
            className={`inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze [&_svg]:size-5 ${
              marcada ? "bg-bronze-strong text-white" : "text-ink hover:bg-bronze-soft-escuro"
            }`}
          >
            {opcao.icone}
            {opcao.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

// Legenda dos tipos (ícone + texto) e, no fim, o filtro opcional de
// parcelas, desligado por padrão. O filtro é um link que liga ou desliga.
function Legenda({ parcelas, semana, visao }: { parcelas: boolean; semana: string | null; visao: Visao | null }) {
  const tipos = TIPOS_DE_EVENTO.filter((tipo) => tipo !== "parcela");
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-surface px-2 py-1 min-[900px]:px-4 min-[900px]:py-3">
      {/* No celular, só o filtro: cada card já traz o ícone e o nome do tipo,
          e a legenda inteira empurraria a agenda para baixo da tela. */}
      <ul aria-label="Tipos de compromisso" className="hidden flex-wrap items-center gap-x-5 gap-y-2 min-[900px]:flex">
        {tipos.map((tipo) => (
          <li key={tipo} className="flex items-center gap-2 text-sm">
            <IconeTipo tipo={tipo} />
            {ROTULO_TIPO[tipo]}
          </li>
        ))}
      </ul>
      <Link
        href={hrefAgenda({ semana, visao, parcelas: !parcelas })}
        aria-label={parcelas ? "Ocultar parcelas" : "Mostrar parcelas"}
        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-bronze-soft-escuro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze min-[900px]:ml-auto"
      >
        {/* A caixinha mostra o estado; o texto acessível diz a ação. */}
        <span
          aria-hidden="true"
          className={`flex size-5 items-center justify-center rounded border-2 ${
            parcelas ? "border-bronze-strong bg-bronze-strong text-white" : "border-muted bg-surface"
          }`}
        >
          {parcelas && <IconeCheck className="size-3.5" />}
        </span>
        <IconeTipo tipo="parcela" />
        Parcelas
      </Link>
    </div>
  );
}

function IconeTipo({ tipo, pequeno = false }: { tipo: TipoEvento; pequeno?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-md ${pequeno ? "size-4 rounded [&_svg]:size-3" : "size-7 [&_svg]:size-4"} ${TOM_DO_TIPO[tipo]}`}
    >
      {ICONE_DO_TIPO[tipo]}
    </span>
  );
}

// Visão Semana. A partir de 1200px, 7 colunas (segunda a domingo); abaixo
// disso (inclusive no celular, quando a pessoa escolhe a Semana), os 7 dias
// um embaixo do outro: as colunas nunca são comprimidas.
function VisaoSemana({
  dias,
  hoje,
  semana: semanaDoLink,
  parcelas,
}: {
  dias: DiaDaAgenda[];
  hoje: string;
  semana: string | null;
  parcelas: boolean;
}) {
  return (
    <ol aria-label="Dias da semana" className="mt-4 grid gap-3 min-[1200px]:grid-cols-7 min-[1200px]:gap-2">
      {dias.map((dia) => {
        const ehHoje = dia.data === hoje;
        const { semana, dia: diaMes } = rotuloCabecalhoDia(dia.data);
        const { visiveis, restantes } = limitarEventosDoDia(dia.eventos);
        return (
          <li
            key={dia.data}
            aria-current={ehHoje ? "date" : undefined}
            className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-surface ${ehHoje ? "border-bronze-strong" : "border-line"}`}
          >
            <div className={`px-3 py-3 ${ehHoje ? "bg-bronze-strong text-white" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">
                  <span className="text-sm uppercase">{semana}</span>{" "}
                  <span className="text-lg min-[1200px]:block">{diaMes}</span>
                </h3>
                {ehHoje && (
                  <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-bronze-strong">Hoje</span>
                )}
              </div>
              {dia.eventos.length > 0 && (
                <p className={`mt-0.5 text-xs ${ehHoje ? "text-white/85" : "text-muted"}`}>{textoQuantidade(dia.eventos.length)}</p>
              )}
            </div>
            {dia.eventos.length > 0 ? (
              <div className="flex flex-col gap-2 p-1.5 min-[1200px]:p-1">
                <ul className="flex flex-col gap-2">
                  {visiveis.map((evento) => (
                    <li key={evento.chave}>
                      <CartaoEvento evento={evento} compacto />
                    </li>
                  ))}
                </ul>
                {/* Dia cheio: os outros ficam na Lista da mesma semana, já no dia. */}
                {restantes > 0 && (
                  <Link
                    href={hrefMaisDoDia(dia.data, { semana: semanaDoLink, parcelas })}
                    className="flex min-h-11 items-center justify-center rounded-lg border border-dashed border-line px-2 text-sm font-semibold text-bronze-strong transition-colors duration-150 hover:border-bronze focus-visible:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze motion-reduce:transition-none"
                  >
                    {textoMais(restantes)}
                  </Link>
                )}
              </div>
            ) : (
              // Dia vazio: discreto e no topo da coluna, sem fundo próprio.
              <p className="flex items-start gap-1.5 px-3 pb-3 text-xs text-muted">
                <IconeAgenda className="size-4 shrink-0 opacity-60" />
                Sem compromissos
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// Visão Lista: só os dias que têm compromissos, com "Hoje", "Amanhã" ou
// "qua, 17/12" no título. É o padrão no celular.
function VisaoLista({ dias, hoje }: { dias: DiaDaAgenda[]; hoje: string }) {
  const comEventos = dias.filter((dia) => dia.eventos.length > 0);
  if (comEventos.length === 0) return null; // o aviso da semana vazia já aparece acima
  return (
    <ol aria-label="Compromissos por dia" className="mt-4 flex flex-col gap-5">
      {comEventos.map((dia) => {
        const ehHoje = dia.data === hoje;
        return (
          <li key={dia.data} id={ancoraDoDia(dia.data)} aria-current={ehHoje ? "date" : undefined} className="scroll-mt-4">
            <div className="mb-2 flex items-baseline gap-2">
              <h3 className={`font-semibold ${ehHoje ? "text-bronze-strong" : ""}`}>{rotuloDiaDaLista(dia.data, hoje)}</h3>
              <span className="text-sm text-muted">{textoQuantidade(dia.eventos.length)}</span>
            </div>
            <ul className="grid gap-2 min-[700px]:grid-cols-2 min-[1200px]:grid-cols-3">
              {dia.eventos.map((evento) => (
                <li key={evento.chave}>
                  <CartaoEvento evento={evento} />
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

const ESTILO_ESTADO: Record<EstadoEvento, { classe: string; icone: ReactNode }> = {
  concluido: { classe: "text-success", icone: <IconeCheck className="size-3.5" /> },
  atrasado: { classe: "text-danger", icone: <IconeAlerta className="size-3.5" /> },
  // Previsto: neutro, com um círculo vazio (ainda vai acontecer).
  previsto: { classe: "text-muted", icone: <span className="size-2.5 rounded-full border-2 border-current" /> },
};

// Um compromisso: o card inteiro é o link para a ficha da obra, na aba
// certa. Nada se edita pela Agenda. Compacto (Semana do computador, colunas
// de ~150px): tipo menor e o endereço fica numa linha com reticências e o completo no title;
// na Lista e no celular, inteiro.
function CartaoEvento({ evento, compacto = false }: { evento: EventoAgenda; compacto?: boolean }) {
  const estado = ESTILO_ESTADO[evento.estado];
  return (
    <Link
      href={evento.href}
      className={`flex min-h-11 flex-col gap-1 rounded-lg border bg-surface px-2 py-2 transition-colors duration-150 hover:border-bronze focus-visible:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze motion-reduce:transition-none ${
        evento.estado === "atrasado" ? "border-danger/40" : "border-line"
      }`}
    >
      {/* Tipo em 12px (11px nas colunas da Semana) com ícone de 16px e espaço
          justo: "Chegada de material" e "Início da produção" cabem numa linha
          nas colunas de ~150px do computador de 1440px. */}
      <span
        className={`flex items-center gap-1 text-xs leading-tight font-semibold tracking-tight ${compacto ? "min-[1200px]:text-[11px]" : ""}`}
      >
        <IconeTipo tipo={evento.tipo} pequeno />
        <span className="min-w-0 break-words">{ROTULO_TIPO[evento.tipo]}</span>
      </span>
      <span className="mt-0.5 text-[15px] leading-snug font-bold break-words">{evento.cliente}</span>
      {evento.detalhe && <span className="text-sm leading-snug font-normal break-words">{evento.detalhe}</span>}
      <span className="flex items-start gap-1 text-xs text-muted" title={compacto ? evento.endereco : undefined}>
        <IconeLocal className="mt-px size-3.5 shrink-0" />
        <span className={`min-w-0 break-words ${compacto ? "min-[1200px]:truncate" : ""}`}>{evento.endereco}</span>
      </span>
      {/* Selo do estado no rodapé do card. */}
      <span className={`mt-1 flex items-center gap-1 border-t border-line pt-1.5 text-xs font-semibold ${estado.classe}`}>
        {estado.icone}
        {ROTULO_ESTADO_EVENTO[evento.estado]}
      </span>
    </Link>
  );
}
