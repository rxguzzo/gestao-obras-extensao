import type { Metadata } from "next";
import { MolduraAcesso } from "@/components/moldura-acesso";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Entrar · Gestão de Obras" };

// A moldura (painel da marca + card) é a mesma do "Esqueci minha senha" e do
// "Definir senha": fica em components/moldura-acesso.tsx.
export default function PaginaLogin() {
  return (
    <MolduraAcesso titulo="Entrar">
      <div className="mt-6">
        <FormularioLogin />
      </div>
      <p className="mt-6 text-sm text-muted">Acesso apenas para usuários convidados.</p>
    </MolduraAcesso>
  );
}
