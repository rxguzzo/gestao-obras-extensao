import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buscarMaterial } from "@/lib/materiais/dados";
import { atualizarMaterial } from "../../actions";
import { FormularioMaterial } from "../../formulario-material";
import { LINK_TEXTO } from "@/components/link-texto";

export const metadata: Metadata = { title: "Editar material · Gestão de Obras" };

export default function PaginaEditarMaterial({ params }: PageProps<"/materiais/[id]/editar">) {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8">
      <Link href="/materiais" className={`text-sm ${LINK_TEXTO}`}>
        ← Voltar para materiais
      </Link>
      <h1 className="mt-4 text-[28px] font-semibold">Editar material</h1>
      {/* O id da URL (params) só existe na requisição: por isso o <Suspense>. */}
      <Suspense fallback={<p className="mt-6 text-muted">Carregando material…</p>}>
        <EdicaoMaterial params={params} />
      </Suspense>
    </main>
  );
}

async function EdicaoMaterial({ params }: Pick<PageProps<"/materiais/[id]/editar">, "params">) {
  const { id } = await params;
  const material = await buscarMaterial(id);
  // Id em formato inválido ou que não existe: página "não encontrado".
  if (!material) notFound();

  const acao = atualizarMaterial.bind(null, material.id);
  const valoresIniciais = { nome: material.nome, prazo: String(material.prazo_dias) };

  // key derivada dos dados (mesmo motivo de clientes e obras: o <Activity>
  // do Next.js guarda o formulário entre navegações). Os mesmos valores vão
  // como "vistos" para a trava otimista: se o banco mudar, a key muda e o
  // formulário recomeça com os dados e os "vistos" novos.
  const versaoDosDados = JSON.stringify(valoresIniciais);

  return (
    <div className="mt-6 rounded-xl border border-line bg-surface p-6">
      <FormularioMaterial
        key={versaoDosDados}
        acao={acao}
        valoresIniciais={valoresIniciais}
        vistos={valoresIniciais}
      />
    </div>
  );
}
