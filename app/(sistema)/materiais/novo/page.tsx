import type { Metadata } from "next";
import Link from "next/link";
import { criarMaterial } from "../actions";
import { FormularioMaterial } from "../formulario-material";
import { LINK_TEXTO } from "@/components/link-texto";

export const metadata: Metadata = { title: "Novo material · Gestão de Obras" };

export default function PaginaNovoMaterial() {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8">
      <Link href="/materiais" className={`text-sm ${LINK_TEXTO}`}>
        ← Voltar para materiais
      </Link>
      <h1 className="mt-4 text-[28px] font-semibold">Novo material</h1>
      <div className="mt-6 rounded-xl border border-line bg-surface p-6">
        <FormularioMaterial acao={criarMaterial} valoresIniciais={{ nome: "", prazo: "" }} />
      </div>
    </main>
  );
}
