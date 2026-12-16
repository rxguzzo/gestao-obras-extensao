import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CardDestaque } from "@/components/financeiro";
import { IconeAgenda, IconeCheck, IconeClientes, IconeEtiqueta, IconeLocal } from "@/components/icones";
import { LINK_TEXTO } from "@/components/link-texto";
import { formatarTelefone } from "@/lib/clientes/telefone";
import type { Obra } from "@/lib/obras/dados";
import { formatarData } from "@/lib/obras/datas";
import type { EstadoMarco, LinhaDoTempo, Marco } from "@/lib/obras/linha-do-tempo";
import type { Comparacao } from "@/lib/obras/realizado";
import { formatarValor } from "@/lib/obras/valor";

// Aba "Dados da obra" da ficha (mockup aprovado docs/mockups/ficha/01 e 03;
// DESIGN.md, "Ficha da obra"):
// - card escuro com foto: a entrega do contrato e quanto falta (ou o atraso,
//   ou a comparação com o contrato depois de entregue);
// - card do cliente: cliente e telefone, endereço, valor fechado e cadastro;
// - linha do tempo: contramarco, medição, início da produção e entrega, com o
//   "Hoje" (lib/obras/linha-do-tempo.ts, função pura com teste).
// A faixa de resumo e o card "Dados da obra" antigos saíram (decisão 1A, 09/12):
// o que eles mostravam está aqui, e o "Editar dados" fica no cabeçalho.

type Props = {
  obra: Obra;
  telefone: string | null; // só dígitos, como no banco
  entrega: Comparacao; // resumoDaEntrega (faltam N dias, atrasada, entregue...)
  linha: LinhaDoTempo;
  fotoCapa: string | null; // miniatura da capa (link assinado) ou null
};

export function DadosObra({ obra, telefone, entrega, linha, fotoCapa }: Props) {
  return (
    <section aria-labelledby="titulo-dados" className="mb-6 flex flex-col gap-4">
      {/* O título existe para o leitor de tela; na tela, os cards abrem a aba (mockup). */}
      <h2 id="titulo-dados" className="sr-only">
        Dados da obra
      </h2>
      <div className="grid gap-4 min-[900px]:grid-cols-[1.6fr_1fr]">
        <CardDestaque
          icone={<IconeAgenda />}
          titulo="Entrega (contrato)"
          explicacao="Combinada no contrato"
          valor={formatarData(obra.dataEntrega)}
          rodape={<TextoEntrega entrega={entrega} />}
          foto={fotoCapa}
        />
        <section aria-labelledby="titulo-cliente" className="rounded-xl border border-line bg-surface p-5">
          <h3 id="titulo-cliente" className="text-xs font-bold tracking-wider text-muted uppercase">
            Cliente e endereço
          </h3>
          <dl className="mt-4 flex flex-col gap-4 text-sm">
            <ItemCliente icone={<IconeClientes />} rotulo="Cliente">
              <span className="font-semibold">{obra.nomeCliente}</span>
              {telefone && <span className="block text-muted tabular-nums">{formatarTelefone(telefone)}</span>}
              <Link href={`/clientes/${obra.clienteId}/editar`} className={`text-sm ${LINK_TEXTO}`}>
                Ver cliente
              </Link>
            </ItemCliente>
            <ItemCliente icone={<IconeLocal />} rotulo="Endereço da obra">
              <span className="font-semibold break-words">{obra.endereco}</span>
            </ItemCliente>
            <ItemCliente icone={<IconeEtiqueta />} rotulo="Valor fechado">
              <span className="font-semibold tabular-nums">{formatarValor(obra.valorFechado)}</span>
              <span className="block text-muted tabular-nums">Cadastrada em {formatarData(obra.cadastradaEm)}</span>
            </ItemCliente>
          </dl>
        </section>
      </div>
      <CardLinhaDoTempo linha={linha} />
    </section>
  );
}

// "Faltam 20 dias" no card escuro. Atraso, entrega hoje e entregue ganham um
// selo com cor (sempre com o texto: nunca só a cor).
const SELO_NO_ESCURO: Record<Comparacao["tom"], string> = {
  neutro: "text-white/85",
  success: "rounded-full bg-success px-2.5 py-0.5 font-semibold text-white",
  warning: "rounded-full bg-warning px-2.5 py-0.5 font-semibold text-ink",
  danger: "rounded-full bg-danger px-2.5 py-0.5 font-semibold text-white",
};

function TextoEntrega({ entrega }: { entrega: Comparacao }) {
  const texto = entrega.texto.charAt(0).toUpperCase() + entrega.texto.slice(1);
  return <p className={`inline-block text-sm ${SELO_NO_ESCURO[entrega.tom]}`}>{texto}</p>;
}

function ItemCliente({ icone, rotulo, children }: { icone: ReactNode; rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="mt-0.5 text-bronze-strong [&_svg]:size-5">
        {icone}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{rotulo}</dt>
        <dd className="flex flex-col items-start">{children}</dd>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Linha do tempo. Uma lista ordenada só (o leitor de tela lê cada marco com a
// data e a situação em texto). Desktop (≥ 900px): horizontal, os marcos a
// distâncias iguais e o "Hoje" entre as datas vizinhas, na proporção dos
// dias. Celular: vertical, como no mockup 03, com a linha "Hoje" entre os
// marcos. As bolinhas e as linhas são decorativas.

const BOLINHA: Record<EstadoMarco, string> = {
  aconteceu: "border-success bg-success text-white",
  proxima: "border-bronze bg-surface",
  futura: "border-line bg-surface",
  contrato: "border-ink bg-ink",
  atrasada: "border-danger bg-surface",
  sem_data: "border-dashed border-line bg-surface",
};

const COR_TEXTO: Record<Comparacao["tom"], string> = {
  neutro: "text-muted",
  success: "font-semibold text-success",
  warning: "font-semibold text-warning-text",
  danger: "font-semibold text-danger",
};

const dm = (data: string) => formatarData(data).slice(0, 5);

function CardLinhaDoTempo({ linha }: { linha: LinhaDoTempo }) {
  const { marcos, hoje } = linha;
  // Celular: o "Hoje" entra depois do último marco com data até hoje.
  const ultimoAteHoje = marcos.reduce((acc, m, i) => (m.data !== null && m.data <= hoje.data ? i : acc), -1);
  // Desktop: quando um marco cai HOJE, a linha vertical do "Hoje" passaria
  // por cima da data e da bolinha desse marco. Nesse caso ela para logo
  // acima da data (h-8 = o topo das datas, top-8): o selo fica em cima da
  // data, ligado a ela por um traço curto, sem cobrir nada.
  const hojeNumMarco = marcos.some((m) => m.data === hoje.data);

  return (
    <section aria-labelledby="titulo-linha" className="rounded-xl border border-line bg-surface p-5 min-[900px]:px-6">
      <h3 id="titulo-linha" className="text-xs font-bold tracking-wider text-muted uppercase">
        Linha do tempo
      </h3>
      <p className="sr-only">Hoje: {formatarData(hoje.data)}.</p>

      {/* Área do desenho: no desktop, margem dos lados para os textos do
          primeiro e do último marco não passarem da caixa, e uma faixa em
          cima só para o selo "Hoje" (não cobre as datas dos marcos). */}
      <div className="relative mt-4 min-[900px]:mx-[4.5rem] min-[900px]:h-40">
        {/* Trilho e parte já percorrida (até hoje), só no desktop. */}
        <div aria-hidden="true" className="absolute inset-x-0 top-[5.25rem] hidden h-1 rounded-full bg-line min-[900px]:block" />
        <div
          aria-hidden="true"
          className="absolute top-[5.25rem] left-0 hidden h-1 rounded-full bg-bronze min-[900px]:block"
          style={{ width: `${hoje.pos}%` }}
        />
        {/* Linha "Hoje" (desktop). */}
        <div
          aria-hidden="true"
          className={`absolute top-0 z-10 hidden -translate-x-1/2 flex-col items-center min-[900px]:flex ${
            hojeNumMarco ? "h-8" : "h-[5.25rem]"
          }`}
          style={{ left: `${hoje.pos}%` }}
        >
          <span className="rounded-full bg-bronze-strong px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white tabular-nums">
            Hoje · {dm(hoje.data)}
          </span>
          <span className="w-0.5 flex-1 bg-bronze-strong" />
        </div>

        {/* Celular: trilho vertical à esquerda. */}
        <div aria-hidden="true" className="absolute top-4 bottom-4 left-[13px] w-1 rounded-full bg-line min-[900px]:hidden" />

        <ol className="relative flex flex-col min-[900px]:block">
          {marcos.map((marco, i) => (
            <MarcoDaLinha key={marco.tipo} marco={marco} hojeDepois={i === ultimoAteHoje} hoje={hoje.data} />
          ))}
          {ultimoAteHoje === -1 && <HojeCelular hoje={hoje.data} primeiro />}
        </ol>
      </div>

      <ul aria-hidden="true" className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-line pt-3 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-success" />
          Aconteceu
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-bronze" />
          Próxima data
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-ink" />
          Compromisso do contrato
        </li>
      </ul>
    </section>
  );
}

function MarcoDaLinha({ marco, hojeDepois, hoje }: { marco: Marco; hojeDepois: boolean; hoje: string }) {
  return (
    <>
      <li
        className="relative grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 py-2.5 min-[900px]:absolute min-[900px]:top-8 min-[900px]:left-[var(--pos)] min-[900px]:flex min-[900px]:w-40 min-[900px]:-translate-x-1/2 min-[900px]:flex-col min-[900px]:items-center min-[900px]:gap-0 min-[900px]:p-0 min-[900px]:text-center"
        // A posição vale só no desktop (no celular a lista é vertical).
        style={{ "--pos": `${marco.pos}%` } as CSSProperties}
      >
        {/* Desktop: a data em cima; celular: à direita. */}
        <span className="col-start-3 row-span-2 row-start-1 text-base font-bold tabular-nums min-[900px]:order-first min-[900px]:h-6 min-[900px]:text-[17px]">
          {marco.data ? dm(marco.data) : "—"}
        </span>
        <span
          aria-hidden="true"
          className={`col-start-1 row-span-2 row-start-1 flex size-7 items-center justify-center rounded-full border-[3px] min-[900px]:my-3 ${BOLINHA[marco.estado]}`}
        >
          {marco.estado === "aconteceu" && <IconeCheck className="size-3.5" />}
        </span>
        <span className="col-start-2 text-sm font-bold">
          {marco.rotulo}
          {marco.data && <span className="sr-only">, {formatarData(marco.data)}</span>}
        </span>
        <span className={`col-start-2 text-xs ${COR_TEXTO[marco.tom]}`}>{marco.texto}</span>
      </li>
      {hojeDepois && <HojeCelular hoje={hoje} />}
    </>
  );
}

// "Hoje" no celular, entre os marcos (no desktop é a linha vertical).
function HojeCelular({ hoje, primeiro = false }: { hoje: string; primeiro?: boolean }) {
  return (
    <li aria-hidden="true" className={`relative flex items-center gap-2 py-1 min-[900px]:hidden ${primeiro ? "order-first" : ""}`}>
      <span className="ml-0.5 h-0.5 w-6 bg-bronze-strong" />
      <span className="rounded-full bg-bronze-strong px-2.5 py-0.5 text-xs font-bold text-white tabular-nums">Hoje · {dm(hoje)}</span>
    </li>
  );
}
