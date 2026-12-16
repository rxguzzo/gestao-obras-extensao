import type { Metadata } from "next";
import { Suspense } from "react";
import { LinkBotao } from "@/components/botao";
import { IconeMais } from "@/components/icones";
import { listarClientes } from "@/lib/clientes/dados";
import { criarObra } from "../actions";
import { FormularioObra } from "../formulario-obra";
import { LateralObra, TopoObra } from "../partes";

export const metadata: Metadata = { title: "Nova obra · Gestão de Obras" };

// Mesmo layout da edição, sem o card de etapa: toda obra nasce no contramarco.
export default function PaginaNovaObra() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-8">
      <TopoObra titulo="Nova obra" />
      {/* A lista de clientes vem do banco (depende da sessão): <Suspense>. */}
      <Suspense fallback={<p className="text-muted">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const clientes = await listarClientes();

  if (clientes.length === 0) {
    return (
      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold">Cadastre um cliente antes de criar uma obra.</h2>
        <p className="mt-2 text-sm text-muted">Toda obra pertence a um cliente.</p>
        <LinkBotao href="/clientes/novo" icone={<IconeMais />} className="mt-4">
          Novo cliente
        </LinkBotao>
      </section>
    );
  }

  return (
    // flex-wrap: no desktop, formulário e lateral lado a lado; se não couber, a lateral desce.
    <div className="flex flex-wrap items-start gap-6">
      <FormularioObra
        acao={criarObra}
        clientes={clientes}
        valoresIniciais={{
          clienteId: "",
          endereco: "",
          valor: "",
          dataContramarco: "",
          dataMedicao: "",
          dataInicioProducao: "",
          dataEntrega: "",
        }}
      />
      <LateralObra />
    </div>
  );
}
