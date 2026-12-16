import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LinkBotao } from "@/components/botao";
import { CapaSecao } from "@/components/capa-secao";
import { IconeMais } from "@/components/icones";
import { listarMateriais } from "@/lib/materiais/dados";
import { formatarPrazo } from "@/lib/materiais/prazo";

export const metadata: Metadata = { title: "Materiais · Gestão de Obras" };

// Mesmo padrão de /clientes (DESIGN.md, "Materiais").
export default function PaginaMateriais({ searchParams }: PageProps<"/materiais">) {
  return (
    <>
      {/* O título fica dentro da capa (é o <h1> da página), como em /obras. */}
      <CapaSecao titulo="Materiais" />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 min-[900px]:px-6">
        {/* O "Novo material" fica na barra do topo (desktop) e no ＋ do
            cabeçalho (celular). O espaço entre a capa e o conteúdo é só o
            py-8 do <main> (32px), como em /obras: o primeiro elemento (aviso,
            linha da busca ou lista) não tem margem em cima. */}
        {/* searchParams e a lista dependem da requisição: ficam em <Suspense>. */}
        <Suspense fallback={null}>
          <AvisoSalvo searchParams={searchParams} />
        </Suspense>

        <Suspense fallback={<p className="text-muted">Carregando materiais…</p>}>
          <ListaMateriais />
        </Suspense>
      </main>
    </>
  );
}

async function AvisoSalvo({ searchParams }: Pick<PageProps<"/materiais">, "searchParams">) {
  const { salvo } = await searchParams;
  // Só conferimos o "1" e mostramos texto FIXO (o parâmetro nunca vai para a tela).
  if (salvo !== "1") return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-success bg-surface p-3 text-sm font-semibold text-success">
      Material salvo.
    </p>
  );
}

async function ListaMateriais() {
  const materiais = await listarMateriais();

  if (materiais.length === 0) {
    return (
      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold">Nenhum material cadastrado ainda.</h2>
        <p className="mt-2 text-sm text-muted">Cadastre os materiais e os prazos para calcular as compras das obras.</p>
        <LinkBotao href="/materiais/novo" icone={<IconeMais />} className="mt-4">
          Novo material
        </LinkBotao>
      </section>
    );
  }

  return (
    // Grade de cards, como em /clientes: colunas de pelo menos ~320px.
    <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))]">
      {materiais.map((material) => (
        <li key={material.id}>
          {/* O card inteiro é o link para a edição. */}
          <Link
            href={`/materiais/${material.id}/editar`}
            className="flex min-h-14 flex-col justify-center gap-0.5 rounded-xl border border-line bg-surface px-4 py-3 transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
          >
            <span className="font-semibold break-words">{material.nome}</span>
            <span className="text-sm text-muted tabular-nums">{formatarPrazo(material.prazo_dias)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
