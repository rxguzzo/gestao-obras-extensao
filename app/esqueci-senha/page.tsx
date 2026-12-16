import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LINK_TEXTO } from "@/components/link-texto";
import { MolduraAcesso } from "@/components/moldura-acesso";
import { FormularioEsqueciSenha } from "./formulario-esqueci-senha";

export const metadata: Metadata = { title: "Esqueci minha senha · Gestão de Obras" };

// Pública (lib/auth/rotas.ts). Também é o destino do /auth/confirmar quando o
// link do e-mail venceu ou já foi usado (?link=invalido): o aviso aparece
// acima do formulário, que já é o caminho para pedir outro link.
export default function PaginaEsqueciSenha({ searchParams }: PageProps<"/esqueci-senha">) {
  return (
    <MolduraAcesso titulo="Esqueci minha senha">
      {/* searchParams depende da requisição: fica no <Suspense> (Cache Components). */}
      <Suspense fallback={null}>
        <AvisoLinkInvalido searchParams={searchParams} />
      </Suspense>
      <p className="mt-2 text-sm text-muted">
        Digite o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
      </p>
      <div className="mt-6">
        <FormularioEsqueciSenha />
      </div>
      <Link href="/login" className={`${LINK_TEXTO} mt-6 inline-block py-1 text-sm`}>
        ← Voltar para o login
      </Link>
    </MolduraAcesso>
  );
}

async function AvisoLinkInvalido({ searchParams }: { searchParams: PageProps<"/esqueci-senha">["searchParams"] }) {
  const { link } = await searchParams;
  const valor = Array.isArray(link) ? link[0] : link;
  if (valor !== "invalido") return null;

  // Texto + cor (DESIGN.md). Cada link do e-mail vale uma vez só e vence.
  return (
    <div role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-ink">
      <p className="font-semibold text-danger">Este link venceu ou já foi usado.</p>
      <p className="mt-1">
        Peça um novo abaixo. Se era um convite e você ainda não tem senha, peça um novo convite a quem
        administra o sistema.
      </p>
    </div>
  );
}
