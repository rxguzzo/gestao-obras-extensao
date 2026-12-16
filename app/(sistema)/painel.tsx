// Painel de Início (Tarefas 5b e 6a; DESIGN.md, "Início"). Só leitura: cada
// item é um link para a ficha da obra. Sempre texto + bolinha (nunca só cor).
//
// Ordem no HTML = ordem no celular (e do leitor de tela): cards de resumo,
// O que fazer hoje, Obras atrasadas, Próximas datas. No desktop, "hoje" e
// "atrasadas" ficam lado a lado e "Próximas datas" ocupa a largura toda,
// com uma coluna por dia (a grade cuida disso).

import Link from "next/link";
import type { ReactNode } from "react";
import { rotuloDia } from "@/lib/obras/datas";
import { hrefObras } from "@/lib/obras/filtro";
import { limitarLista } from "@/lib/painel/limitar";
import { hrefDaAba } from "@/lib/obras/abas";
import { abaDoItem, textoDoItem, type ItemPainel, type Painel, type ResumoPainel } from "@/lib/painel/montar";
import { LINK_TEXTO } from "@/components/link-texto";

// "Obras atrasadas" mostra no máximo 5 obras: uma lista longa deixava o card
// bem mais alto que "O que fazer hoje". As outras ficam no link para /obras.
const MAX_ATRASADAS = 5;

export function PainelInicio({ painel }: { painel: Painel }) {
  const { ficouParaTras, doDia } = painel.hoje;
  const totalHoje = ficouParaTras.length + doDia.length;
  // A ordem é a do montarPainel (entrega atrasada primeiro); só cortamos.
  const atrasadas = limitarLista(painel.atrasadas, MAX_ATRASADAS);

  return (
    <>
      <CardsDeResumo resumo={painel.resumo} />

      {/* Sem items-start: no desktop, os dois cards da mesma linha esticam até
          a altura do maior (o conteúdo continua no topo), para não sobrar um
          vão embaixo do mais baixo. No celular é uma coluna só. */}
      <div className="mt-4 grid gap-4 min-[900px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Secao id="hoje" titulo="O que fazer hoje" subtitulo={plural(totalHoje, "item", "itens")}>
          {totalHoje === 0 ? (
            <Vazio>Nada para hoje.</Vazio>
          ) : (
            <div className="flex flex-col gap-4">
              {ficouParaTras.length > 0 && (
                <Subgrupo titulo="Ficou para trás" classeTitulo="text-warning-text">
                  {ficouParaTras.map((item) => (
                    <li key={chave(item)}>
                      <Item item={item} tom="warning" />
                    </li>
                  ))}
                </Subgrupo>
              )}
              {/* Linha separando as duas partes, só quando as duas existem. */}
              {ficouParaTras.length > 0 && doDia.length > 0 && <hr className="border-line" />}
              {doDia.length > 0 && (
                <Subgrupo titulo="Hoje" classeTitulo="text-muted">
                  {doDia.map((item) => (
                    <li key={chave(item)}>
                      <Item item={item} tom="dia" />
                    </li>
                  ))}
                </Subgrupo>
              )}
            </div>
          )}
        </Secao>

        <Secao id="atrasadas" titulo="Obras atrasadas">
          {painel.atrasadas.length === 0 ? (
            <Vazio>Nenhuma obra atrasada.</Vazio>
          ) : (
            <>
              <ul className="flex flex-col gap-1">
                {atrasadas.visiveis.map((obra) => (
                  <li key={obra.obraId}>
                    <LinhaLink href={`/obras/${obra.obraId}`} bolinha="bg-danger">
                      <span className="font-semibold text-danger">{obra.motivo}</span>
                      <Local cliente={obra.cliente} endereco={obra.endereco} />
                    </LinhaLink>
                  </li>
                ))}
              </ul>
              {/* Só com mais de 5: o total REAL (não só as que ficaram de fora). */}
              {atrasadas.restantes > 0 && (
                <Link
                  href={hrefObras({ q: "", situacao: "atrasadas" })}
                  className={`mt-2 flex min-h-11 items-center px-2 text-sm underline ${LINK_TEXTO}`}
                >
                  Ver todas as {painel.atrasadas.length} obras atrasadas
                </Link>
              )}
            </>
          )}
        </Secao>

        <Secao id="proximas" titulo="Próximas datas" subtitulo="Próximos 7 dias" className="min-[900px]:col-span-2">
          {painel.proximas.length === 0 ? (
            <Vazio>Nenhuma data nos próximos 7 dias.</Vazio>
          ) : (
            // Celular: os dias um embaixo do outro. Desktop: uma coluna por
            // dia (quantas couberem, com pelo menos 220px cada).
            <div className="flex flex-col gap-4 min-[900px]:grid min-[900px]:gap-3 min-[900px]:[grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
              {painel.proximas.map((dia) => (
                <div
                  key={dia.data}
                  className="min-[900px]:rounded-lg min-[900px]:border min-[900px]:border-line min-[900px]:p-3"
                >
                  {/* Cabeçalho do dia: "qui, 19/11" (dia da semana sem fuso). */}
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted tabular-nums">
                    {rotuloDia(dia.data)}
                  </h3>
                  <ul className="mt-1 flex flex-col gap-1">
                    {dia.itens.map((item) => (
                      <li key={chave(item)}>
                        <Item item={item} tom="proxima" />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Secao>
      </div>
    </>
  );
}

// "1 item" / "3 itens".
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// Os 4 cards de resumo (6a). Os números vêm do mesmo montarPainel (nada é
// contado de novo aqui). Cada card leva à lista de obras já filtrada; o de
// pedidos leva ao "O que fazer hoje" desta página. A cor só aparece quando
// o número é maior que zero (um "0" vermelho chamaria atenção à toa), e
// sempre junto com o texto.
function CardsDeResumo({ resumo }: { resumo: ResumoPainel }) {
  return (
    <ul aria-label="Resumo" className="mt-6 grid grid-cols-2 gap-3 min-[900px]:grid-cols-4 min-[900px]:gap-4">
      <CardResumo
        href={hrefObras({ q: "", situacao: "em-andamento" })}
        titulo="Obras em andamento"
        numero={resumo.emAndamento}
        detalhe={`${resumo.noPrazo} no prazo`}
      />
      <CardResumo
        href={hrefObras({ q: "", situacao: "atrasadas" })}
        titulo="Atrasadas"
        numero={resumo.atrasadas}
        detalhe={`${resumo.entregaVencida} com entrega vencida`}
        tom={{ bolinha: "bg-danger", numero: "text-danger" }}
      />
      <CardResumo
        href={hrefObras({ q: "", situacao: "em-risco" })}
        titulo="Em risco"
        numero={resumo.emRisco}
        detalhe="obras com compras a resolver"
        tom={{ bolinha: "bg-warning", numero: "text-warning-text" }}
      />
      {/* O rótulo diz PEDIDOS: este card conta pedidos de compra, não obras
          (por isso o número pode ser maior que o de "Em risco"). */}
      <CardResumo
        href="/#hoje"
        titulo="Pedidos para hoje"
        numero={resumo.pedidosHoje}
        detalhe={
          resumo.pedidosEsquecidos > 0
            ? plural(resumo.pedidosEsquecidos, "esquecido", "esquecidos")
            : "nenhum esquecido"
        }
        tom={{ bolinha: "bg-bronze", numero: "text-ink" }}
      />
    </ul>
  );
}

function CardResumo({
  href,
  titulo,
  numero,
  detalhe,
  tom,
}: {
  href: string;
  titulo: string;
  numero: number;
  detalhe: string;
  tom?: { bolinha: string; numero: string };
}) {
  const comCor = tom !== undefined && numero > 0;
  return (
    <li>
      <Link
        href={href}
        className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze min-[900px]:p-5"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-muted">
          {comCor && <span className={`size-2 shrink-0 rounded-full ${tom.bolinha}`} aria-hidden="true" />}
          {titulo}
        </span>
        <span className={`mt-1 text-[32px] leading-tight font-bold tabular-nums ${comCor ? tom.numero : "text-ink"}`}>
          {numero}
        </span>
        <span className="mt-1 text-sm text-muted">{detalhe}</span>
      </Link>
    </li>
  );
}

// "Ficou para trás" / "Hoje": rótulo de seção e a lista.
function Subgrupo({ titulo, classeTitulo, children }: { titulo: string; classeTitulo: string; children: ReactNode }) {
  return (
    <div>
      <h3 className={`px-2 text-xs font-semibold uppercase tracking-wider ${classeTitulo}`}>{titulo}</h3>
      <ul className="mt-1 flex flex-col gap-1">{children}</ul>
    </div>
  );
}

// Um item pode repetir obra e tipo (duas compras da mesma obra), então a
// chave junta tudo o que o identifica.
const chave = (item: ItemPainel) =>
  `${item.tipo}-${item.obraId}-${item.material ?? ""}-${item.data ?? ""}-${item.parcelaId ?? ""}`;

// Cores do DESIGN.md: o que já passou em aviso (bolinha warning + texto
// warning-text); o que é do dia com bolinha bronze; as próximas datas neutras.
const BOLINHA = { warning: "bg-warning", dia: "bg-bronze", proxima: "bg-muted" } as const;
const TITULO = { warning: "text-warning-text", dia: "text-ink", proxima: "text-ink" } as const;

function Item({ item, tom }: { item: ItemPainel; tom: keyof typeof BOLINHA }) {
  return (
    // Abre a ficha já na aba do item (compras, financeiro ou dados).
    <LinhaLink href={hrefDaAba(item.obraId, abaDoItem(item.tipo))} bolinha={BOLINHA[tom]}>
      <span className={`font-semibold ${TITULO[tom]}`}>{textoDoItem(item).titulo}</span>
      <Local cliente={item.cliente} endereco={item.endereco} />
    </LinhaLink>
  );
}

// A linha inteira é o link (alvo grande no celular, mínimo de 44px).
function LinhaLink({ href, bolinha, children }: { href: string; bolinha: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-start gap-3 rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-bg focus-visible:outline-2 focus-visible:outline-bronze"
    >
      <span className={`mt-2 size-2 shrink-0 rounded-full ${bolinha}`} aria-hidden="true" />
      <span className="flex min-w-0 flex-col">{children}</span>
    </Link>
  );
}

function Local({ cliente, endereco }: { cliente: string; endereco: string }) {
  return (
    <span className="text-sm break-words text-muted">
      {cliente} · {endereco}
    </span>
  );
}

function Secao({
  id,
  titulo,
  subtitulo,
  className = "",
  children,
}: {
  id: string;
  titulo: string;
  subtitulo?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // id: o card "Pedidos para hoje" leva a /#hoje. scroll-mt deixa um
    // respiro acima do card quando a página rola até ele.
    <section
      id={id}
      aria-labelledby={`titulo-${id}`}
      className={`scroll-mt-4 rounded-xl border border-line bg-surface p-6 ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={`titulo-${id}`} className="text-xl font-semibold">
          {titulo}
        </h2>
        {subtitulo && <span className="text-sm text-muted tabular-nums">{subtitulo}</span>}
      </div>
      {children}
    </section>
  );
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted">{children}</p>;
}
