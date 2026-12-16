import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarraEtapas } from "@/components/barra-etapas";
import { LinkBotao } from "@/components/botao";
import { CapaSecao } from "@/components/capa-secao";
import { FiltroCelular } from "@/components/filtro-celular";
import { IconeCheck, IconeMais } from "@/components/icones";
import { LinhaBusca } from "@/components/linha-busca";
import { listarComprasPorObra } from "@/lib/compras/dados";
import { listarObras, type Obra } from "@/lib/obras/dados";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { numeroEtapa, rotuloEtapa, TOTAL_ETAPAS } from "@/lib/obras/etapas";
import { LINK_TEXTO } from "@/components/link-texto";
import {
  agruparPorCliente,
  ordenarAtrasadasPrimeiro,
  filtrarObras,
  hrefObras,
  lerFiltro,
  ROTULO_FILTRO,
  SITUACOES_FILTRO,
  type FiltroSituacao,
} from "@/lib/obras/filtro";
import { situacaoDaObra, textoDaSituacao, type TextoSituacao } from "@/lib/obras/situacao";
import { formatarValor } from "@/lib/obras/valor";
import { SeloSituacao } from "./selo-situacao";

export const metadata: Metadata = { title: "Obras · Gestão de Obras" };

export default function PaginaObras({ searchParams }: PageProps<"/obras">) {
  return (
    <>
      <CapaSecao titulo="Obras" />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 min-[900px]:px-6">
        {/* searchParams e a lista dependem da requisição: ficam em <Suspense>. */}
        <Suspense fallback={null}>
          <AvisoSalvo searchParams={searchParams} />
        </Suspense>

        <Suspense fallback={<p className="text-muted">Carregando obras…</p>}>
          <ListaObras searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function AvisoSalvo({ searchParams }: Pick<PageProps<"/obras">, "searchParams">) {
  const { salvo } = await searchParams;
  // Só conferimos se é "1" e mostramos texto FIXO: o valor do parâmetro
  // nunca vai para a tela (qualquer um pode montar um link com ?salvo=...).
  if (salvo !== "1") return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-success bg-surface p-3 text-sm font-semibold text-success">
      Obra salva.
    </p>
  );
}

// Grade: quantas colunas de pelo menos ~420px couberem (1 no celular, 2 em
// 1280px, 3 em telas largas como 1920px). O min(100%, 420px) evita estourar
// a tela em celulares estreitos.
const GRADE = "grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr))]";

// Bolinha de cada filtro (texto + cor; "Em andamento" e "Concluídas" sem cor).
const BOLINHA_FILTRO: Partial<Record<FiltroSituacao, string>> = {
  atrasadas: "bg-danger",
  "em-risco": "bg-warning",
  "no-prazo": "bg-success",
};

// Lista (Tarefa 6a): busca + filtros por situação, e as obras agrupadas por
// cliente. O filtro e a busca vêm da URL (?q=...&situacao=...) e são
// aplicados AQUI, em memória (filtrarObras): o texto da busca nunca entra
// numa consulta ao banco.
async function ListaObras({ searchParams }: Pick<PageProps<"/obras">, "searchParams">) {
  const filtro = lerFiltro(await searchParams);
  const { emAndamento, concluidas } = await listarObras();
  // Situação de cada obra (Tarefa 5a): as compras de TODAS as obras vêm numa
  // consulta só (ver listarComprasPorObra), e não uma por obra.
  // (new Date() aqui é seguro: a consulta acima já tornou esta parte da
  // página "por requisição"; ver criarClienteServidor.)
  const todas = [...emAndamento, ...concluidas];
  const comprasPorObra = await listarComprasPorObra(todas);
  const hoje = hojeEmSaoPaulo(new Date());
  const comSituacao = todas.map((obra) => {
    const situacao = situacaoDaObra(obra, comprasPorObra.get(obra.id) ?? [], hoje);
    return { ...obra, tipoSituacao: situacao.tipo, texto: textoDaSituacao(situacao) };
  });

  if (todas.length === 0) {
    return (
      <section className="rounded-xl border border-line bg-surface p-6">
        <p className="text-xl font-semibold">Nenhuma obra cadastrada ainda.</p>
        <LinkBotao href="/obras/nova" icone={<IconeMais />} className="mt-4">
          Nova obra
        </LinkBotao>
      </section>
    );
  }

  const { obras, contagens } = filtrarObras(comSituacao, filtro);
  // Dentro de cada cliente: entrega vencida primeiro (contrato mais antigo),
  // depois as outras atrasadas, depois o resto (mais recentes primeiro).
  const grupos = agruparPorCliente(ordenarAtrasadasPrimeiro(obras, hoje));
  // Os 5 filtros, com endereço e contagem: as pílulas do desktop e o filtro
  // compacto do celular mostram exatamente os mesmos.
  const filtros = SITUACOES_FILTRO.map((situacao) => ({
    situacao,
    rotulo: ROTULO_FILTRO[situacao],
    contagem: contagens[situacao],
    href: hrefObras({ q: filtro.q, situacao }),
    bolinha: BOLINHA_FILTRO[situacao] ?? null,
    ativo: situacao === filtro.situacao,
  }));

  return (
    <>
      {/* Filtros: links (cada um é um endereço que dá para abrir direto,
          como fazem os cards do Início), com a contagem já considerando a
          busca. O ativo tem fundo ink e aria-current. No desktop, pílulas;
          no celular, um controle só (components/filtro-celular.tsx). A busca
          e o "Nova obra" ficam na barra do topo (desktop) e no cabeçalho
          (celular). */}
      <nav aria-label="Filtrar por situação" className="hidden min-[900px]:block">
        <ul className="flex flex-wrap gap-2">
          {filtros.map((item) => (
            <li key={item.situacao}>
              <Link
                href={item.href}
                aria-current={item.ativo ? "true" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze ${
                  item.ativo ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink hover:border-bronze"
                }`}
              >
                {item.bolinha && <span className={`size-2 rounded-full ${item.bolinha}`} aria-hidden="true" />}
                {item.rotulo}
                <span className={`tabular-nums ${item.ativo ? "text-white/80" : "text-muted"}`}>{item.contagem}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <FiltroCelular itens={filtros} />

      {/* Busca ativa, só no celular. O filtro não se repete aqui: ele já
          aparece no próprio controle. "Limpar busca" mantém a situação. */}
      {filtro.q && <LinhaBusca q={filtro.q} hrefLimpar={hrefObras({ q: "", situacao: filtro.situacao })} className="mt-3" />}

      {grupos.length === 0 ? (
        <p className="mt-6 text-muted">
          {filtro.q ? "Nenhuma obra encontrada com essa busca." : "Nenhuma obra neste filtro."}
        </p>
      ) : (
        <div className="mt-6 flex flex-col gap-8">
          {grupos.map((grupo) => (
            <section key={grupo.clienteId} aria-labelledby={`cliente-${grupo.clienteId}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
                <h2 id={`cliente-${grupo.clienteId}`} className="text-lg font-semibold break-words">
                  {grupo.nomeCliente}{" "}
                  <span className="text-sm font-normal text-muted tabular-nums">
                    {grupo.obras.length} {grupo.obras.length === 1 ? "obra" : "obras"}
                  </span>
                </h2>
                {/* Ainda não existe página de detalhe do cliente: leva à edição. */}
                <Link
                  href={`/clientes/${grupo.clienteId}`}
                  className={`flex min-h-11 items-center text-sm underline ${LINK_TEXTO}`}
                >
                  Ver cliente<span className="sr-only"> {grupo.nomeCliente}</span>
                </Link>
              </div>
              <ul className={`mt-4 ${GRADE}`}>
                {grupo.obras.map((obra) => (
                  <li key={obra.id}>
                    <CardObra obra={obra} situacao={obra.texto} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function CardObra({ obra, situacao }: { obra: Obra; situacao: TextoSituacao }) {
  const concluida = obra.etapa === "concluida";

  return (
    // O card inteiro é o link (alvo grande no celular). Concluídas: sem o
    // hover bronze, para ficarem mais discretas.
    <Link
      href={`/obras/${obra.id}`}
      className={`block rounded-xl border border-line bg-surface p-5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze ${
        concluida ? "" : "hover:border-bronze"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <span className="text-[17px] font-semibold break-words">{obra.nomeCliente}</span>
        <span className="font-semibold whitespace-nowrap tabular-nums">{formatarValor(obra.valorFechado)}</span>
      </div>
      <p className="mt-1 text-sm break-words text-muted">{obra.endereco}</p>

      {/* Situação: selo (texto + cor) e o motivo mais grave, ou quanto falta
          para a entrega. A lista completa fica na edição. */}
      <div className="mt-3 flex flex-col items-start gap-1">
        <SeloSituacao texto={situacao} />
        {/* Entrega do contrato vencida: o motivo em vermelho (danger, sempre
            junto do texto "Entrega vencida há N dias"). */}
        {situacao.detalhe && (
          <p className={`text-sm ${situacao.entregaVencida ? "font-semibold text-danger" : "text-ink"}`}>
            {situacao.detalhe}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-3">
        {concluida ? (
          // Estado sempre com texto + cor (nunca só cor), conforme o DESIGN.md.
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-success px-3 py-1 text-sm font-semibold text-success">
            <IconeCheck className="size-4" />
            Concluída
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-bronze-soft px-3 py-1 text-sm text-ink">
            {rotuloEtapa(obra.etapa)}
          </span>
        )}
        <span className="shrink-0 text-sm whitespace-nowrap text-muted tabular-nums">
          {numeroEtapa(obra.etapa)} de {TOTAL_ETAPAS}
        </span>
        <BarraEtapas etapa={obra.etapa} className="min-w-16 flex-1" />
      </div>
    </Link>
  );
}
