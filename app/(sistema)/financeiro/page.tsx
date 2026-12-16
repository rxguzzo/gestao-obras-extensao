import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { CapaSecao } from "@/components/capa-secao";
import { EstadoDaParcela } from "../obras/selo-situacao";
import { GraficoMensal } from "./grafico-mensal";
import { carregarObrasFinanceiras } from "@/lib/financeiro/carregar";
import { centavosDeDecimal, formatarCentavos } from "@/lib/financeiro/dinheiro";
import { estadoDaParcela, textoComprasSemValor } from "@/lib/financeiro/parcelas";
import { recebimentosPorMes } from "@/lib/financeiro/grafico";
import { DIAS_PROXIMOS_VENCIMENTOS, montarVisaoFinanceira, type ItemParcela } from "@/lib/financeiro/visao";
import { hrefDaAba } from "@/lib/obras/abas";
import { listarObras } from "@/lib/obras/dados";
import { formatarData, hojeEmSaoPaulo } from "@/lib/obras/datas";

export const metadata: Metadata = { title: "Financeiro · Gestão de Obras" };

// Página /financeiro (Etapa 5; DESIGN.md, "Financeiro"): visão de TODAS as
// obras (também as concluídas: o pagamento costuma vir depois da entrega).
// Só leitura: cada item abre a ficha da obra na aba Financeiro, onde as
// parcelas são editadas. Entre os cards e as listas, o gráfico "Recebido ×
// a receber por mês" (lib/financeiro/grafico.ts). Faturamento, custo e
// lucro por mês e por ano ficam para os Indicadores (Etapa 2).
export default function PaginaFinanceiro() {
  return (
    <>
      <CapaSecao titulo="Financeiro" />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 min-[900px]:px-6">
        <Suspense fallback={<p className="text-muted">Carregando o financeiro…</p>}>
          <ConteudoFinanceiro />
        </Suspense>
      </main>
    </>
  );
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

async function ConteudoFinanceiro() {
  const { emAndamento, concluidas } = await listarObras();
  const obras = await carregarObrasFinanceiras([...emAndamento, ...concluidas], "/financeiro");
  // "hoje" depois das consultas: elas leem os cookies da sessão, o que marca
  // a página como da requisição. Antes disso, o new Date() quebra o build
  // (Cache Components não deixa pré-renderizar um valor que muda).
  const hoje = hojeEmSaoPaulo(new Date());
  const visao = montarVisaoFinanceira(obras, hoje);
  const semValor = textoComprasSemValor(visao.totais.comprasSemValor);
  const grafico = recebimentosPorMes(
    obras.flatMap((obra) => obra.parcelas),
    hoje,
  );

  return (
    <>
      <ul aria-label="Resumo" className="grid grid-cols-1 gap-3 min-[600px]:grid-cols-2 min-[1200px]:grid-cols-4 min-[900px]:gap-4">
        <Card
          href="#saldo"
          titulo="A receber"
          valor={formatarCentavos(visao.totais.saldoAReceber)}
          detalhe={
            visao.totais.recebidoAMais > 0
              ? `recebido a mais: ${formatarCentavos(visao.totais.recebidoAMais)}`
              : `de ${formatarCentavos(visao.totais.valorFechado)} fechados`
          }
        />
        <Card
          href="#vencidas"
          titulo="Vencidas"
          valor={formatarCentavos(visao.totais.vencidas.total)}
          detalhe={visao.vencidas.length > 0 ? plural(visao.vencidas.length, "parcela", "parcelas") : "nenhuma parcela vencida"}
          tom={visao.vencidas.length > 0 ? { bolinha: "bg-danger", valor: "text-danger" } : undefined}
        />
        <Card
          href="#proximas"
          titulo={`Próximos ${DIAS_PROXIMOS_VENCIMENTOS} dias`}
          valor={formatarCentavos(visao.proximas30.total)}
          detalhe={visao.proximas30.quantidade > 0 ? plural(visao.proximas30.quantidade, "parcela", "parcelas") : "nenhum vencimento"}
        />
        <Card
          titulo="Lucro sobre o material"
          valor={formatarCentavos(visao.totais.lucroMaterial)}
          detalhe={semValor ? `incompleto: ${semValor}` : "valor fechado − compras"}
          tom={semValor ? { bolinha: "bg-warning", valor: "text-ink" } : undefined}
        />
      </ul>
      <p className="mt-2 text-xs text-muted">
        Lucro sobre o material = valor fechado − compras. Não inclui mão de obra, instalação nem impostos.
      </p>

      <GraficoMensal dados={grafico} />

      <div className="mt-8 grid gap-6 min-[1200px]:grid-cols-2">
        <Secao id="vencidas" titulo="Parcelas vencidas" vazio="Nenhuma parcela vencida.">
          {visao.vencidas.map((item) => (
            <ItemDeParcela key={item.parcela.id} item={item} hoje={hoje} />
          ))}
        </Secao>
        <Secao
          id="proximas"
          titulo={`Próximos vencimentos (${DIAS_PROXIMOS_VENCIMENTOS} dias)`}
          vazio={`Nenhum vencimento nos próximos ${DIAS_PROXIMOS_VENCIMENTOS} dias.`}
        >
          {visao.proximas.map((item) => (
            <ItemDeParcela key={item.parcela.id} item={item} hoje={hoje} />
          ))}
        </Secao>
      </div>

      <div className="mt-6">
        <Secao id="saldo" titulo="Saldo por obra" vazio="Nenhuma obra com saldo a receber ou recebido a mais.">
          {visao.saldoPorObra.map(({ obraId, nomeCliente, endereco, resumo }) => (
            <li key={obraId}>
              <LinkObra obraId={obraId}>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{nomeCliente}</span>
                  <span className="block text-sm text-muted break-words">{endereco}</span>
                </span>
                <span className="shrink-0 text-right">
                  {resumo.saldoAReceber > 0 ? (
                    <span className="block font-semibold tabular-nums">{formatarCentavos(resumo.saldoAReceber)}</span>
                  ) : (
                    <span className="block font-semibold text-warning-text tabular-nums">
                      Recebido a mais {formatarCentavos(resumo.recebidoAMais)}
                    </span>
                  )}
                  <span className="block text-sm text-muted tabular-nums">
                    recebido {formatarCentavos(resumo.recebido)}
                  </span>
                </span>
              </LinkObra>
            </li>
          ))}
        </Secao>
      </div>
    </>
  );
}

function Card({
  href,
  titulo,
  valor,
  detalhe,
  tom,
}: {
  href?: string;
  titulo: string;
  valor: string;
  detalhe: string;
  tom?: { bolinha: string; valor: string };
}) {
  const conteudo = (
    <>
      <span className="flex items-center gap-2 text-sm font-semibold text-muted">
        {tom && <span className={`size-2 shrink-0 rounded-full ${tom.bolinha}`} aria-hidden="true" />}
        {titulo}
      </span>
      {/* Sem quebrar o "R$" do número: nas 4 colunas (≥ 1200px) o card fica
          estreito, então o tamanho acompanha a largura da tela. */}
      <span
        className={`mt-1 text-[28px] leading-tight font-bold whitespace-nowrap tabular-nums min-[1200px]:text-[clamp(20px,1.7vw,28px)] ${tom ? tom.valor : "text-ink"}`}
      >
        {valor}
      </span>
      <span className="mt-1 text-sm text-muted">{detalhe}</span>
    </>
  );
  const classe = "flex h-full flex-col rounded-xl border border-line bg-surface p-4 min-[900px]:p-5";
  return (
    <li>
      {href ? (
        <Link
          href={href}
          className={`${classe} transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze`}
        >
          {conteudo}
        </Link>
      ) : (
        <div className={classe}>{conteudo}</div>
      )}
    </li>
  );
}

function Secao({ id, titulo, vazio, children }: { id: string; titulo: string; vazio: string; children: ReactNode[] }) {
  return (
    <section id={id} aria-labelledby={`titulo-${id}`} className="scroll-mt-6 rounded-xl border border-line bg-surface">
      <h2 id={`titulo-${id}`} className="px-4 pt-4 text-xl font-semibold min-[900px]:px-6 min-[900px]:pt-6">
        {titulo}
      </h2>
      {children.length === 0 ? (
        <p className="px-4 pt-2 pb-4 text-sm text-muted min-[900px]:px-6 min-[900px]:pb-6">{vazio}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-t border-line">{children}</ul>
      )}
    </section>
  );
}

function LinkObra({ obraId, children }: { obraId: string; children: ReactNode }) {
  return (
    <Link
      href={hrefDaAba(obraId, "financeiro")}
      className="flex items-start gap-3 px-4 py-3 transition-colors duration-150 hover:bg-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bronze min-[900px]:px-6"
    >
      {children}
    </Link>
  );
}

function ItemDeParcela({ item, hoje }: { item: ItemParcela; hoje: string }) {
  const estado = estadoDaParcela(item.parcela, hoje);
  return (
    <li>
      <LinkObra obraId={item.obraId}>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words">{item.nomeCliente}</span>
          <span className="block text-sm text-muted break-words">{item.endereco}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold tabular-nums">{formatarCentavos(centavosDeDecimal(item.parcela.valor))}</span>
          <span className="block text-sm text-muted tabular-nums">
            {estado === "vencida"
              ? `venceu em ${formatarData(item.parcela.vencimento)} (${plural(item.diasDeAtraso, "dia", "dias")})`
              : `vence em ${formatarData(item.parcela.vencimento)}`}
          </span>
          <span className="mt-0.5 block text-sm">
            <EstadoDaParcela estado={estado} />
          </span>
        </span>
      </LinkObra>
    </li>
  );
}
