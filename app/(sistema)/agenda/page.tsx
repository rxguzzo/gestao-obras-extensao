import type { Metadata } from "next";
import { Suspense } from "react";
import { IconeAgenda } from "@/components/icones";
import { totalDeEventos, eventosDaAgenda, type ParcelaParaAgenda } from "@/lib/agenda/eventos";
import { diasDaSemana, lerFiltroParcelas, lerSemana, lerVisao } from "@/lib/agenda/semana";
import { listarComprasPorObra } from "@/lib/compras/dados";
import { listarParcelasPorObra } from "@/lib/financeiro/dados";
import type { Parcela } from "@/lib/financeiro/parcelas";
import { listarObras } from "@/lib/obras/dados";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { ConteudoAgenda } from "./partes";

export const metadata: Metadata = { title: "Agenda · Gestão de Obras" };

// Agenda da semana (Etapa 4; DESIGN.md, "Agenda"; mockup em
// docs/mockups/agenda). SÓ VISUALIZAÇÃO: não tem dados próprios nem ações.
// Os compromissos são calculados a cada acesso das datas que já existem
// (lib/agenda/eventos.ts), e cada um abre a ficha da obra na aba certa.
// É a mesma agenda para os dois sócios.
//
// O topo é fixo (pré-montado); a semana depende da URL e do banco, então
// fica num <Suspense>.
export default function PaginaAgenda({ searchParams }: PageProps<"/agenda">) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 min-[900px]:px-6 min-[900px]:py-8">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="hidden size-14 shrink-0 items-center justify-center rounded-xl bg-bronze-soft text-bronze-strong min-[600px]:flex"
        >
          <IconeAgenda className="size-7" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-bold">Agenda da semana</h1>
          <p className="mt-1 text-muted">Medições, produções, entregas e chegadas de material da semana.</p>
        </div>
      </div>

      <Suspense fallback={<p className="mt-8 text-muted">Carregando a agenda…</p>}>
        <Semana searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Semana({ searchParams }: Pick<PageProps<"/agenda">, "searchParams">) {
  const params = await searchParams;
  const visao = lerVisao(params.visao);
  const comParcelas = lerFiltroParcelas(params.parcelas);

  // As mesmas leituras do Início, cada uma numa consulta só (sem N+1). Todas
  // as obras, também as concluídas: uma semana passada mostra o que
  // aconteceu. As parcelas só são lidas com o filtro ligado.
  const { emAndamento, concluidas } = await listarObras();
  const obras = [...emAndamento, ...concluidas];
  const [comprasPorObra, parcelasPorObra] = await Promise.all([
    listarComprasPorObra(obras),
    comParcelas
      ? listarParcelasPorObra(
          obras.map((obra) => obra.id),
          "/agenda",
        )
      : Promise.resolve(new Map<string, Parcela[]>()),
  ]);
  const compras = obras.flatMap((obra) =>
    (comprasPorObra.get(obra.id) ?? []).map((compra) => ({
      compraId: compra.id,
      obraId: obra.id,
      nomeMaterial: compra.nomeMaterial,
      prazoDias: compra.prazoDias,
      pedido: compra.pedido,
      chegada: compra.chegada,
    })),
  );
  const parcelas: ParcelaParaAgenda[] = obras.flatMap((obra) =>
    (parcelasPorObra.get(obra.id) ?? []).map((parcela) => ({
      parcelaId: parcela.id,
      obraId: obra.id,
      valor: parcela.valor,
      vencimento: parcela.vencimento,
      recebidaEm: parcela.recebidaEm,
    })),
  );

  // "hoje" depois das consultas (elas tornam a página "da requisição"; antes
  // disso, o new Date() quebra o build com o Cache Components).
  const hoje = hojeEmSaoPaulo(new Date());
  const segunda = lerSemana(params.semana, hoje);
  const dias = eventosDaAgenda({ obras, compras, parcelas }, diasDaSemana(segunda), hoje, { parcelas: comParcelas });

  return (
    <ConteudoAgenda
      dias={dias}
      total={totalDeEventos(dias)}
      hoje={hoje}
      segunda={segunda}
      semanaAtual={lerSemana(undefined, hoje)}
      visao={visao}
      parcelas={comParcelas}
    />
  );
}
