import type { Metadata } from "next";
import Link from "next/link";
import { criarCliente } from "../actions";
import { FormularioCliente } from "../formulario-cliente";
import { LINK_TEXTO } from "@/components/link-texto";

export const metadata: Metadata = { title: "Novo cliente · Gestão de Obras" };

export default function PaginaNovoCliente() {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8">
      <Link href="/clientes" className={`text-sm ${LINK_TEXTO}`}>
        ← Voltar para clientes
      </Link>
      <h1 className="mt-4 text-[28px] font-semibold">Novo cliente</h1>
      <div className="mt-6 rounded-xl border border-line bg-surface p-6">
        <FormularioCliente acao={criarCliente} valoresIniciais={{ nome: "", telefone: "", observacoes: "" }} />
      </div>
    </main>
  );
}
