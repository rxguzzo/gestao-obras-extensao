import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MolduraAcesso } from "@/components/moldura-acesso";
import { lerSessaoDoLink } from "@/lib/auth/sessao-link";
import { log } from "@/lib/log";
import { obterRequestId } from "@/lib/requisicao";
import { FormularioDefinirSenha } from "./formulario-definir-senha";

export const metadata: Metadata = { title: "Definir senha · Gestão de Obras" };

// Tela "Definir senha", aberta pelo /auth/confirmar depois que o link do
// e-mail (convite ou recuperação) foi aceito. A pessoa já tem sessão.
export default function PaginaDefinirSenha() {
  return (
    <MolduraAcesso titulo="Definir senha">
      {/* A moldura é fixa (pré-montada); a checagem da sessão depende da
          requisição e por isso fica dentro do <Suspense> (Cache Components). */}
      <Suspense fallback={null}>
        <ConteudoDefinirSenha />
      </Suspense>
    </MolduraAcesso>
  );
}

async function ConteudoDefinirSenha() {
  // Trava (lib/auth/sessao-link.ts): só uma sessão aberta por link de convite
  // ou recuperação, há menos de 1 hora, chega ao formulário. Quem entrou com
  // senha (ou abriu o link há mais tempo) volta ao Início.
  const sessao = await lerSessaoDoLink();
  if (!sessao.pode) {
    // Só os nomes dos métodos (ex.: "password"), sem dado pessoal: ajuda a
    // entender uma recusa inesperada.
    log.info("definir senha: sessão sem link recente, indo ao Início", {
      requestId: await obterRequestId(),
      rota: "/definir-senha",
      metodosLogin: sessao.metodos,
    });
    redirect("/");
  }

  return (
    <>
      {/* O e-mail é da própria pessoa: confirma em qual conta ela está. */}
      <p className="mt-2 text-sm text-muted">
        Conta: <span className="font-semibold text-ink">{sessao.email}</span>
      </p>
      <div className="mt-6">
        <FormularioDefinirSenha />
      </div>
    </>
  );
}
