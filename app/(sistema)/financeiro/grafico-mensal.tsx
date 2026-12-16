import type { ReactNode } from "react";
import { TituloSecao } from "@/components/financeiro";
import { IconeIndicadores } from "@/components/icones";
import { formatarCentavos } from "@/lib/financeiro/dinheiro";
import { escalaDoGrafico, formatarReaisCurto, type MesGrafico, type Recebimentos } from "@/lib/financeiro/grafico";

// Gráfico "Recebido × a receber por mês" do /financeiro (DESIGN.md,
// "Gráficos"). HTML + CSS próprios, sem biblioteca; os números chegam
// prontos de lib/financeiro/grafico.ts (recorte temporal documentado lá).
// - Desktop (≥ 700px): colunas verticais empilhadas, eixo com valores
//   "redondos", rótulo do total em cima de cada coluna.
// - Celular: uma linha por mês, com a barra deitada (10 colunas não caberiam).
// Os dois desenhos são decorativos (aria-hidden): a tabela equivalente, com
// os valores exatos em centavos, fica logo abaixo ("Ver os valores em tabela").
// Cores (nunca só cor: o previsto tem contorno tracejado e tudo tem legenda):
// recebido = bronze escuro; vencido e não recebido = danger; previsto =
// bronze claro com contorno tracejado. O mês atual tem fundo destacado e
// "este mês" no rótulo.

const SERIES = [
  { chave: "recebido", rotulo: "Recebido", classe: "bg-bronze-strong" },
  { chave: "vencido", rotulo: "Vencido e não recebido", classe: "bg-danger" },
  { chave: "previsto", rotulo: "Previsto (a receber)", classe: "border border-dashed border-bronze bg-bronze-soft" },
] as const;

type Serie = (typeof SERIES)[number]["chave"];

export function GraficoMensal({ dados }: { dados: Recebimentos }) {
  const { meses, totais, fora, maximo } = dados;
  const primeiro = meses[0];
  const ultimo = meses[meses.length - 1];
  const atual = meses.find((m) => m.tipo === "atual");
  const escala = escalaDoGrafico(maximo);
  const totalPeriodo = totais.recebido + totais.vencido + totais.previsto;
  // Série vencida só aparece (na legenda) quando existe no período.
  const series = SERIES.filter((s) => s.chave !== "vencido" || totais.vencido > 0);

  return (
    <section aria-labelledby="titulo-grafico" className="mt-8 rounded-xl border border-line bg-surface pb-5">
      <TituloSecao
        id="titulo-grafico"
        icone={<IconeIndicadores />}
        titulo="Recebido × a receber por mês"
        subtitulo={`Últimos 6 meses, ${atual?.rotuloLongo ?? "o mês atual"} e os próximos 3. O recebido conta na data do recebimento; o que falta receber, no vencimento.`}
      />

      {maximo === 0 ? (
        <p className="mx-4 mt-4 rounded-lg border border-dashed border-line bg-bg px-4 py-4 text-sm text-muted min-[900px]:mx-6">
          Nenhuma parcela recebida ou a receber entre {primeiro.rotulo} e {ultimo.rotulo}.
        </p>
      ) : (
        <div className="mt-4 px-4 min-[900px]:px-6">
          <p className="sr-only">Os valores de cada mês estão na tabela logo abaixo do gráfico.</p>
          <Colunas meses={meses} escala={escala} />
          <Linhas meses={meses} topo={escala.topo} />

          <ul className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {series.map((s) => (
              <li key={s.chave} className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-3.5 shrink-0 rounded-sm ${s.classe}`} />
                {s.rotulo}
                <span className="font-semibold whitespace-nowrap tabular-nums">{formatarCentavos(totais[s.chave])}</span>
              </li>
            ))}
            <li className="flex items-center gap-2 rounded-lg bg-bronze-soft px-3 py-1.5 min-[900px]:ml-auto">
              Total no período
              <span className="font-bold whitespace-nowrap tabular-nums">{formatarCentavos(totalPeriodo)}</span>
            </li>
          </ul>

          {(fora.vencidasAntes.quantidade > 0 || fora.depois.quantidade > 0) && (
            <ul className="mt-3 flex flex-col gap-1 text-sm text-muted">
              {fora.vencidasAntes.quantidade > 0 && (
                <li>
                  Fora do gráfico: {plural(fora.vencidasAntes.quantidade, "parcela vencida", "parcelas vencidas")} antes de{" "}
                  {primeiro.rotulo} ({formatarCentavos(fora.vencidasAntes.total)}), na lista &quot;Parcelas vencidas&quot;.
                </li>
              )}
              {fora.depois.quantidade > 0 && (
                <li>
                  Fora do gráfico: {plural(fora.depois.quantidade, "parcela vence", "parcelas vencem")} depois de{" "}
                  {ultimo.rotulo} ({formatarCentavos(fora.depois.total)}).
                </li>
              )}
            </ul>
          )}

          <TabelaEquivalente meses={meses} totais={totais} />
        </div>
      )}
    </section>
  );
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const porcento = (valor: number, topo: number) => `${(valor / topo) * 100}%`;

// Segmentos empilhados de um mês, na ordem recebido → vencido → previsto
// (de baixo para cima nas colunas; da esquerda para a direita nas linhas).
// Um valor pequeno, mas que existe, nunca some (mínimo de 2px).
function Segmentos({ mes, direcao }: { mes: MesGrafico; direcao: "coluna" | "linha" }) {
  return SERIES.filter((s) => mes[s.chave as Serie] > 0).map((s) => (
    <span
      key={s.chave}
      className={`block shrink-0 ${direcao === "coluna" ? "min-h-0.5 w-full" : "h-full min-w-0.5"} ${s.classe}`}
      style={{ flexGrow: mes[s.chave as Serie], flexBasis: 0 }}
    />
  ));
}

// Desktop: colunas verticais.
function Colunas({ meses, escala }: { meses: MesGrafico[]; escala: { topo: number; marcas: number[] } }) {
  return (
    <div aria-hidden="true" className="hidden min-[700px]:block">
      <div className="flex">
        {/* Eixo: valores redondos, de baixo para cima. */}
        <div className="relative mr-2 h-64 w-20 shrink-0 text-right text-xs text-muted tabular-nums">
          <div className="absolute inset-x-0 top-6 bottom-0">
            {escala.marcas.map((marca) => (
              <span key={marca} className="absolute right-0 translate-y-1/2" style={{ bottom: porcento(marca, escala.topo) }}>
                {formatarReaisCurto(marca)}
              </span>
            ))}
          </div>
        </div>
        <div className="relative h-64 flex-1">
          <div className="absolute inset-x-0 top-6 bottom-0">
            {escala.marcas.map((marca) => (
              <span
                key={marca}
                className={`absolute inset-x-0 border-t ${marca === 0 ? "border-ink/40" : "border-line"}`}
                style={{ bottom: porcento(marca, escala.topo) }}
              />
            ))}
            <div className="absolute inset-0 flex">
              {meses.map((mes) => (
                <div key={mes.chave} className={`relative flex flex-1 justify-center ${mes.tipo === "atual" ? "bg-bronze-soft/50" : ""}`}>
                  {mes.total > 0 && (
                    <>
                      <span
                        className="absolute left-1/2 -translate-x-1/2 pb-1 text-xs font-semibold whitespace-nowrap tabular-nums"
                        style={{ bottom: porcento(mes.total, escala.topo) }}
                      >
                        {formatarReaisCurto(mes.total)}
                      </span>
                      <div
                        className="absolute bottom-0 flex w-3/5 max-w-14 flex-col-reverse overflow-hidden rounded-t-md"
                        style={{ height: porcento(mes.total, escala.topo) }}
                      >
                        <Segmentos mes={mes} direcao="coluna" />
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Meses embaixo das colunas. */}
      <div className="ml-22 flex">
        {meses.map((mes) => (
          <span
            key={mes.chave}
            className={`flex-1 pt-2 text-center text-sm ${mes.tipo === "atual" ? "font-semibold text-ink" : "text-muted"}`}
          >
            {mes.rotulo}
            {mes.tipo === "atual" && <span className="block text-xs font-normal text-bronze-strong">este mês</span>}
          </span>
        ))}
      </div>
      <div className="mt-3 ml-22 flex gap-2 text-xs text-muted">
        <span className="flex-[6] rounded-md bg-bg px-2 py-1 text-center">Recebimentos (6 meses)</span>
        <span className="flex-1 rounded-md bg-bronze-soft px-2 py-1 text-center text-ink">Atual</span>
        <span className="flex-[3] rounded-md bg-bg px-2 py-1 text-center">Previsão (3 meses)</span>
      </div>
    </div>
  );
}

// Celular: uma linha por mês, com a barra deitada.
function Linhas({ meses, topo }: { meses: MesGrafico[]; topo: number }) {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-1 min-[700px]:hidden">
      {meses.map((mes) => (
        <li
          key={mes.chave}
          className={`grid grid-cols-[3.75rem_minmax(0,1fr)_5.5rem] items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
            mes.tipo === "atual" ? "bg-bronze-soft/60" : ""
          }`}
        >
          <span className={mes.tipo === "atual" ? "font-semibold" : "text-muted"}>
            {mes.rotulo}
            {mes.tipo === "atual" && <span className="block text-xs font-normal text-bronze-strong">este mês</span>}
          </span>
          <span className="flex h-5 overflow-hidden rounded-sm bg-bg">
            <span className="flex h-full" style={{ width: porcento(mes.total, topo) }}>
              <Segmentos mes={mes} direcao="linha" />
            </span>
          </span>
          <span className="text-right text-xs font-semibold whitespace-nowrap tabular-nums">
            {mes.total > 0 ? formatarReaisCurto(mes.total) : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

// A tabela com os valores exatos: o equivalente acessível do gráfico.
function TabelaEquivalente({ meses, totais }: { meses: MesGrafico[]; totais: Recebimentos["totais"] }) {
  const celula = "px-3 py-2 text-right whitespace-nowrap tabular-nums";
  return (
    <details className="mt-4">
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-bronze-strong hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze">
        Ver os valores em tabela
      </summary>
      <div className="mt-2 overflow-x-auto rounded-lg border border-line">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Recebido, vencido e previsto por mês, em reais</caption>
          <thead className="bg-bronze-soft">
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-semibold">
                Mês
              </th>
              <th scope="col" className={celula}>
                Recebido
              </th>
              <th scope="col" className={celula}>
                Vencido
              </th>
              <th scope="col" className={celula}>
                Previsto
              </th>
              <th scope="col" className={celula}>
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {meses.map((mes) => (
              <tr key={mes.chave} className={`border-t border-line ${mes.tipo === "atual" ? "bg-bronze-soft/40" : ""}`}>
                <th scope="row" className="px-3 py-2 text-left font-normal whitespace-nowrap">
                  {mes.rotulo}
                  {mes.tipo === "atual" && " (este mês)"}
                </th>
                <Valor classe={celula} centavos={mes.recebido} />
                <Valor classe={celula} centavos={mes.vencido} />
                <Valor classe={celula} centavos={mes.previsto} />
                <Valor classe={`${celula} font-semibold`} centavos={mes.total} />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line font-semibold">
              <th scope="row" className="px-3 py-2 text-left">
                Total
              </th>
              <Valor classe={celula} centavos={totais.recebido} />
              <Valor classe={celula} centavos={totais.vencido} />
              <Valor classe={celula} centavos={totais.previsto} />
              <Valor classe={celula} centavos={totais.recebido + totais.vencido + totais.previsto} />
            </tr>
          </tfoot>
        </table>
      </div>
    </details>
  );
}

function Valor({ centavos, classe }: { centavos: number; classe: string }): ReactNode {
  return <td className={classe}>{formatarCentavos(centavos)}</td>;
}
