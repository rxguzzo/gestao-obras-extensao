import type { ReactNode } from "react";
import { ROTULO_ESTADO } from "@/lib/compras/estado";
import { alinharRotulo, type Alinhamento, type BarraCompra, type Cronograma, type TomCompra } from "@/lib/obras/cronograma";
import { formatarData } from "@/lib/obras/datas";

// Cronograma da ficha (Tarefa 6b; DESIGN.md, "Ficha da obra"). Só desenha:
// as posições (% da largura) vêm prontas de lib/obras/cronograma.ts.
//
// Acessibilidade: o desenho é aria-hidden (barras não têm significado para
// o leitor de tela). No lugar dele, uma lista escondida (sr-only) com as
// mesmas datas, em texto. Na tela, cada linha tem rótulo em texto e cada
// barra tem cor + padrão (a de atenção é listrada): nunca só cor.
//
// Celular: o desenho tem largura mínima e rola na horizontal dentro da caixa.

const dm = (data: string) => formatarData(data).slice(0, 5); // "2026-11-14" → "14/11"

// Rótulos perto das bordas: alinharRotulo (função pura, com teste) decide
// de que lado da marca o texto fica, para não passar da borda da caixa (o
// que criava uma rolagem horizontal no desktop). As larguras são uma
// estimativa de cada texto em % da MENOR área do tempo (720px − 150px da
// coluna de rótulos = 570px); em telas maiores sobra folga.
const LARGURA_ROTULO = { data: 6, hoje: 15 }; // "14/12" ≈ 34px; "Hoje · 18/11" ≈ 85px
const DESLOCAR: Record<Alinhamento, string> = {
  esquerda: "", // o texto começa na marca
  centro: "-translate-x-1/2",
  direita: "-translate-x-full", // o texto termina na marca
};

// Largura da coluna dos rótulos (a mesma em todas as linhas e na régua).
const COLUNA = "grid grid-cols-[150px_1fr]";

const BARRA: Record<TomCompra, string> = {
  chegou: "bg-success",
  previsto: "border border-bronze bg-bronze-soft",
  // Listras (padrão) além da cor, para não depender só da cor.
  atencao:
    "border border-warning [background:repeating-linear-gradient(135deg,var(--color-bronze-soft)_0_5px,var(--color-warning)_5px_7px)]",
};

export function CronogramaObra({ cronograma }: { cronograma: Cronograma }) {
  const { marcas, marcos, compras, producao, entrega, hoje } = cronograma;

  return (
    <section aria-labelledby="titulo-cronograma" className="mb-6 rounded-xl border border-line bg-surface p-4 min-[900px]:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="titulo-cronograma" className="text-xl font-semibold">
          Cronograma das compras
        </h2>
        <Legenda />
      </div>

      <ListaParaLeitorDeTela cronograma={cronograma} />

      {/* tabIndex + rótulo: quem usa teclado consegue rolar a caixa no celular. */}
      <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Cronograma (role para os lados)">
        <div className="min-w-[720px]" aria-hidden="true">
          {/* Régua: as datas das marcações. */}
          <div className={COLUNA}>
            <div />
            <div className="relative h-6 text-xs text-muted tabular-nums">
              {marcas.map((marca) => (
                <span
                  key={marca.data}
                  className={`absolute top-0 whitespace-nowrap ${DESLOCAR[alinharRotulo(marca.pos, LARGURA_ROTULO.data, "esquerda")]}`}
                  style={{ left: `${marca.pos}%` }}
                >
                  {dm(marca.data)}
                </span>
              ))}
            </div>
          </div>

          <div className="relative">
            {/* Linhas verticais das marcações e a linha "Hoje", por cima de todas as linhas. */}
            <div className={`pointer-events-none absolute inset-0 ${COLUNA}`}>
              <div />
              <div className="relative">
                {marcas.map((marca) => (
                  <span key={marca.data} className="absolute inset-y-0 w-px bg-line" style={{ left: `${marca.pos}%` }} />
                ))}
                <span className="absolute inset-y-0 z-10 w-0.5 bg-bronze" style={{ left: `${hoje.pos}%` }} />
              </div>
            </div>

            {marcos.length > 0 && (
              <Linha titulo="Marcos" detalhe={marcos.map((m) => (m.tipo === "contramarco" ? "contramarco" : "medição")).join(" · ")}>
                {marcos.map((marco) => (
                  <Losango key={marco.tipo} pos={marco.pos} cor={marco.aconteceu ? "bg-ink" : "border-2 border-ink bg-surface"} rotulo={dm(marco.data)} />
                ))}
              </Linha>
            )}

            {compras.map((compra) => (
              <Linha key={compra.material} titulo={compra.material} detalhe={detalheCompra(compra)}>
                {compra.esquerda !== null && compra.largura !== null && (
                  <span
                    className={`absolute top-1/2 h-3 min-w-2 -translate-y-1/2 rounded-full ${BARRA[compra.tom]}`}
                    style={{ left: `${compra.esquerda}%`, width: `${compra.largura}%` }}
                  />
                )}
              </Linha>
            ))}

            {producao && (
              <Linha titulo="Produção" detalhe={`${dm(producao.inicio)} → ${dm(producao.fim)}`}>
                <span
                  className="absolute top-1/2 h-3 min-w-2 -translate-y-1/2 rounded-full bg-ink"
                  style={{ left: `${producao.esquerda}%`, width: `${producao.largura}%` }}
                />
              </Linha>
            )}

            <Linha
              titulo="Entrega"
              detalhe={entrega.realizada ? `entregue em ${dm(entrega.realizada)}` : "combinada no contrato"}
            >
              <Losango pos={entrega.pos} cor="bg-bronze" rotulo={dm(entrega.contrato)} />
              {entrega.posRealizada !== null && entrega.realizada && (
                <Losango pos={entrega.posRealizada} cor="bg-success" rotulo={dm(entrega.realizada)} />
              )}
            </Linha>
          </div>

          {/* Etiqueta "Hoje" embaixo da linha. */}
          <div className={COLUNA}>
            <div />
            <div className="relative h-7">
              <span
                className={`absolute top-1 ${DESLOCAR[alinharRotulo(hoje.pos, LARGURA_ROTULO.hoje, "centro")]} rounded-full bg-bronze-soft px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-bronze-strong tabular-nums`}
                style={{ left: `${hoje.pos}%` }}
              >
                Hoje · {dm(hoje.data)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Texto embaixo do nome do material, conforme o estado da compra.
function detalheCompra(compra: BarraCompra): string {
  if (compra.inicio === null || compra.fim === null) return "sem data";
  switch (compra.estado) {
    case "chegou":
      return `chegou em ${dm(compra.fim)}`;
    case "pedido_esquecido":
      return `iniciar era ${dm(compra.inicio)}`;
    case "a_caminho":
    case "chegada_atrasada":
      return `prevista ${dm(compra.fim)}`;
    case "a_pedir":
      return `iniciar em ${dm(compra.inicio)}`;
    case "aguardando_medicao":
      return "aguardando medição";
  }
}

function Linha({ titulo, detalhe, children }: { titulo: string; detalhe: string; children: ReactNode }) {
  return (
    <div className={`${COLUNA} min-h-14 border-b border-line last:border-b-0`}>
      <div className="flex flex-col justify-center py-2 pr-3">
        <span className="text-sm font-semibold break-words">{titulo}</span>
        <span className="text-xs text-muted">{detalhe}</span>
      </div>
      <div className="relative">{children}</div>
    </div>
  );
}

// Marco (contramarco, medição, entrega): losango centralizado na marca e a
// data embaixo. Só a data muda de lado perto das bordas (alinharRotulo);
// o losango fica sempre em cima da data certa.
function Losango({ pos, cor, rotulo }: { pos: number; cor: string; rotulo: string }) {
  return (
    // Ponto de referência sem tamanho, no centro vertical da linha.
    <span className="absolute top-1/2 h-0 w-0" style={{ left: `${pos}%` }}>
      {/* z-20: o losango e a data ficam POR CIMA da linha "Hoje" (z-10). Sem
          isso, quando um marco cai hoje, a linha cortava a data ao meio. A
          data tem fundo branco, então a linha some atrás dela (15/12/2026). */}
      <span className={`absolute -top-[9px] z-20 size-3 -translate-x-1/2 rotate-45 ${cor}`} />
      <span
        className={`absolute top-[6px] z-20 rounded-sm bg-surface px-0.5 text-[11px] font-semibold whitespace-nowrap text-ink tabular-nums ${DESLOCAR[alinharRotulo(pos, LARGURA_ROTULO.data, "centro")]}`}
      >
        {rotulo}
      </span>
    </span>
  );
}

function Legenda() {
  const item = (amostra: string, texto: string) => (
    <li className="flex items-center gap-1.5">
      <span className={`h-2.5 w-5 rounded-full ${amostra}`} aria-hidden="true" />
      {texto}
    </li>
  );
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted" aria-label="Legenda do cronograma">
      {item(BARRA.chegou, "Chegou")}
      {item(BARRA.previsto, "Previsto")}
      {item(BARRA.atencao, "Atenção")}
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-0.5 bg-bronze" aria-hidden="true" />
        Hoje
      </li>
    </ul>
  );
}

// As mesmas datas do desenho, em texto, só para o leitor de tela.
function ListaParaLeitorDeTela({ cronograma }: { cronograma: Cronograma }) {
  const { marcos, compras, producao, entrega, hoje } = cronograma;
  const data = (d: string) => formatarData(d);
  return (
    <ul className="sr-only">
      <li>Hoje: {data(hoje.data)}</li>
      {marcos.map((marco) => (
        <li key={marco.tipo}>
          {marco.tipo === "contramarco" ? "Contramarco" : "Medição técnica"}: {data(marco.data)}
          {marco.aconteceu ? " (aconteceu)" : ""}
        </li>
      ))}
      {compras.map((compra) => (
        <li key={compra.material}>
          {compra.material} ({ROTULO_ESTADO[compra.estado]}):{" "}
          {compra.inicio && compra.fim
            ? `iniciar ${data(compra.inicio)}, ${compra.chegou ? "chegou em" : "chegada prevista"} ${data(compra.fim)}`
            : "sem data"}
        </li>
      ))}
      {producao && (
        <li>
          Produção: {producao.inicioReal ? "começou em" : "início planejado"} {data(producao.inicio)}, até {data(producao.fim)}
        </li>
      )}
      <li>
        Entrega do contrato: {data(entrega.contrato)}
        {entrega.realizada ? `; entregue em ${data(entrega.realizada)}` : ""}
      </li>
    </ul>
  );
}
