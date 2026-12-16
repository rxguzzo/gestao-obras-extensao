import Link from "next/link";
import type { ReactNode } from "react";
import { TituloSecao } from "@/components/financeiro";
import { IconeAlerta, IconeIndicadores } from "@/components/icones";
import { composicaoDoValorFechado, formatarPercentual } from "@/lib/financeiro/composicao";
import { formatarCentavos } from "@/lib/financeiro/dinheiro";
import { textoComprasSemValor, type ResumoFinanceiro } from "@/lib/financeiro/parcelas";
import { hrefDaAba } from "@/lib/obras/abas";

// "Composição do valor fechado" (aba Financeiro da ficha; DESIGN.md,
// "Gráficos"): uma barra horizontal do valor fechado, dividida em custo de
// material (bronze escuro) e lucro sobre o material (bronze claro). CSS
// puro, sem biblioteca. A barra é decorativa (aria-hidden): a legenda logo
// abaixo diz os mesmos números em texto, para todos.
// Casos especiais (lib/financeiro/composicao.ts): sem custo e custo maior
// que o valor fechado não viram barra com percentuais.

// Texto dentro do trecho da barra só quando ele tem largura para isso (no
// celular, só o valor; o rótulo com o percentual fica na legenda).
const DECIMOS_MINIMOS_PARA_TEXTO = 220;

export function ComposicaoDoValor({ obraId, resumo }: { obraId: string; resumo: ResumoFinanceiro }) {
  const composicao = composicaoDoValorFechado(resumo);
  const provisorio = composicao.tipo !== "sem_valor_fechado" && composicao.provisorio;
  const semValor = textoComprasSemValor(resumo.comprasSemValor);

  return (
    <div className="mt-8">
      <TituloSecao
        id="titulo-composicao"
        icone={<IconeIndicadores />}
        titulo="Composição do valor fechado"
        subtitulo="Quanto do valor fechado vai para o custo de material e quanto sobra como lucro sobre o material."
        direita={
          provisorio &&
          semValor && (
            <Link
              href={hrefDaAba(obraId, "compras")}
              className="flex min-h-11 items-start gap-2 self-start rounded-lg bg-warning/15 px-3 py-2 text-sm text-warning-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze min-[900px]:max-w-[26rem]"
            >
              <IconeAlerta className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-semibold">Resultado provisório: há {semValor}.</span> O custo e o lucro sobre o
                material podem mudar. Preencher nas compras ›
              </span>
            </Link>
          )
        }
      />

      <div className="mt-4 px-4 min-[900px]:px-6">
        {composicao.tipo === "sem_valor_fechado" && <Vazio>Sem valor fechado para dividir.</Vazio>}

        {composicao.tipo === "sem_custo" && (
          <Vazio>
            {composicao.totalCompras === 0
              ? "Nenhuma compra cadastrada: ainda não há custo de material para dividir o valor fechado."
              : "Nenhuma compra tem valor informado: preencha os valores nas compras para ver a composição."}
          </Vazio>
        )}

        {composicao.tipo === "normal" && (
          <>
            <div className="flex flex-col gap-3 min-[900px]:flex-row min-[900px]:items-center">
              <div aria-hidden="true" className="flex h-14 w-full overflow-hidden rounded-lg border border-line min-[900px]:w-auto min-[900px]:flex-1">
                <Trecho decimos={composicao.decimosCusto} classe="bg-bronze-strong text-white">
                  {formatarCentavos(composicao.custo)}
                  <span className="block text-xs font-normal opacity-90 max-[899px]:hidden">
                    Custo de material ({formatarPercentual(composicao.decimosCusto)})
                  </span>
                </Trecho>
                {composicao.decimosLucro > 0 && (
                  <Trecho decimos={composicao.decimosLucro} classe="bg-bronze-soft text-ink">
                    {formatarCentavos(composicao.lucro)}
                    <span className="block text-xs font-normal text-muted max-[899px]:hidden">
                      Lucro sobre o material ({formatarPercentual(composicao.decimosLucro)})
                    </span>
                  </Trecho>
                )}
              </div>
              <p className="flex items-baseline gap-2 text-sm min-[900px]:flex-col min-[900px]:items-end min-[900px]:gap-0">
                <span className="text-muted">Valor fechado</span>
                <span className="text-lg font-bold whitespace-nowrap tabular-nums">
                  {formatarCentavos(composicao.valorFechado)}
                </span>
              </p>
            </div>
            <ul className="mt-3 flex flex-col gap-1 text-sm min-[600px]:flex-row min-[600px]:flex-wrap min-[600px]:gap-x-6">
              <ItemLegenda cor="bg-bronze-strong">
                Custo de material: <Valor>{formatarCentavos(composicao.custo)}</Valor> (
                {formatarPercentual(composicao.decimosCusto)})
              </ItemLegenda>
              <ItemLegenda cor="bg-bronze-soft border border-bronze">
                Lucro sobre o material{provisorio ? " (provisório)" : ""}: <Valor>{formatarCentavos(composicao.lucro)}</Valor>{" "}
                ({formatarPercentual(composicao.decimosLucro)})
              </ItemLegenda>
            </ul>
          </>
        )}

        {composicao.tipo === "custo_maior" && (
          <>
            <div
              aria-hidden="true"
              className="flex min-h-14 items-center rounded-lg border border-danger bg-danger/10 px-4 py-2 text-sm font-semibold text-danger"
            >
              <span>
                Custo de material <span className="whitespace-nowrap">{formatarCentavos(composicao.custo)}</span> · passa
                o valor fechado (<span className="whitespace-nowrap">{formatarCentavos(composicao.valorFechado)}</span>)
              </span>
            </div>
            <p className="mt-3 text-sm font-semibold text-danger">
              O custo de material passa o valor fechado em <Valor>{formatarCentavos(composicao.excedente)}</Valor>.
              Lucro sobre o material{provisorio ? " (provisório)" : ""}: <Valor>{formatarCentavos(-composicao.excedente)}</Valor>.
            </p>
          </>
        )}

        <p className="mt-2 text-xs text-muted">
          Lucro sobre o material = valor fechado − custo de material. Não é lucro líquido: não inclui mão de obra,
          instalação nem impostos.
        </p>
      </div>
    </div>
  );
}

function Trecho({ decimos, classe, children }: { decimos: number; classe: string; children: ReactNode }) {
  return (
    <div
      className={`flex min-w-0 flex-col justify-center overflow-hidden px-3 text-sm leading-tight font-bold whitespace-nowrap tabular-nums ${classe}`}
      style={{ width: `${decimos / 10}%` }}
    >
      {decimos >= DECIMOS_MINIMOS_PARA_TEXTO ? children : null}
    </div>
  );
}

function ItemLegenda({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span aria-hidden="true" className={`size-3 shrink-0 rounded-sm ${cor}`} />
      <span>{children}</span>
    </li>
  );
}

function Valor({ children }: { children: ReactNode }) {
  return <span className="font-semibold whitespace-nowrap tabular-nums">{children}</span>;
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-line bg-bg px-4 py-4 text-sm text-muted">{children}</p>;
}
