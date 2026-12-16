import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LinkBotao } from "@/components/botao";
import { CapaSecao } from "@/components/capa-secao";
import { IconeMais } from "@/components/icones";
import { LinhaBusca } from "@/components/linha-busca";
import { filtrarClientes } from "@/lib/clientes/busca";
import { listarClientes } from "@/lib/clientes/dados";
import { formatarTelefone } from "@/lib/clientes/telefone";
import { lerTextoBusca } from "@/lib/obras/filtro";
import { LINK_TEXTO } from "@/components/link-texto";

export const metadata: Metadata = { title: "Clientes · Gestão de Obras" };

export default function PaginaClientes({ searchParams }: PageProps<"/clientes">) {
  return (
    <>
      {/* O título fica dentro da capa (é o <h1> da página), como em /obras. */}
      <CapaSecao titulo="Clientes" />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 min-[900px]:px-6">
        {/* O "Novo cliente" fica na barra do topo (desktop) e no ＋ do
            cabeçalho (celular). O espaço entre a capa e o conteúdo é só o
            py-8 do <main> (32px), como em /obras: o primeiro elemento (aviso,
            linha da busca ou lista) não tem margem em cima. */}
        {/* searchParams e a lista dependem da requisição: ficam em <Suspense>. */}
        <Suspense fallback={null}>
          <AvisoSalvo searchParams={searchParams} />
        </Suspense>

        <Suspense fallback={<p className="text-muted">Carregando clientes…</p>}>
          <ListaClientes searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function AvisoSalvo({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const { salvo } = await searchParams;
  // Só conferimos se é "1" e mostramos um texto FIXO. O valor do parâmetro
  // nunca vai para a tela: qualquer um pode montar um link com ?salvo=<texto>.
  if (salvo !== "1") return null;

  return (
    // role="status": o leitor de tela anuncia a mensagem sem interromper.
    <p role="status" className="mb-6 rounded-lg border border-success bg-surface p-3 text-sm font-semibold text-success">
      Cliente salvo.
    </p>
  );
}

// Busca (?q=...): a lista é a mesma que a página já carregava, filtrada em
// memória (filtrarClientes). O texto da busca nunca entra numa consulta ao
// banco. No desktop, o campo fica na barra do topo; no celular, na 🔍 do
// cabeçalho (components/campo-busca.tsx).
async function ListaClientes({ searchParams }: Pick<PageProps<"/clientes">, "searchParams">) {
  const q = lerTextoBusca((await searchParams).q);
  const clientes = await listarClientes();

  if (clientes.length === 0) {
    return (
      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold">Nenhum cliente cadastrado ainda.</h2>
        <p className="mt-2 text-sm text-muted">Cadastre o primeiro cliente para depois criar as obras dele.</p>
        <LinkBotao href="/clientes/novo" icone={<IconeMais />} className="mt-4">
          Novo cliente
        </LinkBotao>
      </section>
    );
  }

  const encontrados = filtrarClientes(clientes, q);

  return (
    <>
      {/* Busca ativa, só no celular (no desktop, o campo do topo mostra o texto). */}
      {q && <LinhaBusca q={q} hrefLimpar="/clientes" className="mb-3" />}

      {encontrados.length === 0 ? (
        <p className="text-muted">
          Nenhum cliente encontrado para <span className="font-semibold text-ink break-words">“{q}”</span>.{" "}
          <Link
            href="/clientes"
            className={`inline-flex min-h-11 items-center underline ${LINK_TEXTO}`}
          >
            Limpar busca
          </Link>
        </p>
      ) : (
        <GradeClientes clientes={encontrados} />
      )}
    </>
  );
}

function GradeClientes({ clientes }: { clientes: Awaited<ReturnType<typeof listarClientes>> }) {
  return (
    // Grade de cards, como em /obras: com 1440px de largura, uma lista em
    // linhas deixava o nome muito longe do telefone. Quantas colunas de
    // pelo menos ~320px couberem (1 no celular, 4 em telas largas).
    <ul className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))]">
      {clientes.map((cliente) => (
        <li key={cliente.id}>
          {/* O card inteiro é o link: alvo de toque grande no celular. */}
          <Link
            href={`/clientes/${cliente.id}/editar`}
            className="flex min-h-14 flex-col justify-center gap-0.5 rounded-xl border border-line bg-surface px-4 py-3 transition-colors duration-150 hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
          >
            <span className="font-semibold break-words">{cliente.nome}</span>
            <span className="text-sm text-muted tabular-nums">
              {cliente.telefone ? formatarTelefone(cliente.telefone) : "Sem telefone"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
