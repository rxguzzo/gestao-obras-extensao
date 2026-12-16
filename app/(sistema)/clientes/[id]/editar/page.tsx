import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { buscarCliente } from "@/lib/clientes/dados";
import { formatarTelefone } from "@/lib/clientes/telefone";
import { atualizarCliente } from "../../actions";
import { FormularioCliente } from "../../formulario-cliente";
import { LINK_TEXTO } from "@/components/link-texto";
import { carregarObrasFinanceiras } from "@/lib/financeiro/carregar";
import { formatarCentavos } from "@/lib/financeiro/dinheiro";
import { textoComprasSemValor, type ResumoFinanceiro } from "@/lib/financeiro/parcelas";
import { montarVisaoFinanceira } from "@/lib/financeiro/visao";
import { hrefDaAba } from "@/lib/obras/abas";
import { listarObrasDoCliente } from "@/lib/obras/dados";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";

export const metadata: Metadata = { title: "Editar cliente · Gestão de Obras" };

export default function PaginaEditarCliente({ params }: PageProps<"/clientes/[id]/editar">) {
  return (
    <main className="mx-auto w-full max-w-[640px] flex-1 px-4 py-8">
      <Link href="/clientes" className={`text-sm ${LINK_TEXTO}`}>
        ← Voltar para clientes
      </Link>
      <h1 className="mt-4 text-[28px] font-semibold">Editar cliente</h1>
      {/* O id da URL (params) só existe na requisição: por isso o <Suspense>. */}
      <Suspense fallback={<p className="mt-6 text-muted">Carregando cliente…</p>}>
        <EdicaoCliente params={params} />
      </Suspense>
    </main>
  );
}

async function EdicaoCliente({ params }: Pick<PageProps<"/clientes/[id]/editar">, "params">) {
  const { id } = await params;
  const cliente = await buscarCliente(id);
  // Id em formato inválido ou que não existe: página "não encontrado" (404).
  if (!cliente) notFound();

  // .bind "prende" o id como primeiro argumento da action. O formulário
  // continua chamando a action só com (estado, formData).
  const acao = atualizarCliente.bind(null, cliente.id);

  const valoresIniciais = {
    nome: cliente.nome,
    // Mostramos o telefone já formatado; ao salvar, o servidor tira a máscara de novo.
    telefone: cliente.telefone ? formatarTelefone(cliente.telefone) : "",
    observacoes: cliente.observacoes ?? "",
  };

  // Por que a key? Com o Cache Components, o Next.js não desmonta a página
  // quando você navega para outra: ele a esconde com o <Activity> do React e
  // guarda até 3 rotas, com o estado React (useActionState) e o que estava
  // digitado nos campos. Ao voltar para esta edição, o formulário escondido
  // reaparecia com os valores ANTIGOS, ignorando os dados novos do servidor
  // (o useActionState só usa o valor inicial na primeira montagem).
  //
  // Uma key diferente faz o React criar o componente do zero. Derivando a key
  // dos dados do banco: se o cliente mudou, o formulário recomeça com os
  // dados novos; se nada mudou, um rascunho não salvo é preservado.
  // A key fica só na memória do navegador (os mesmos dados já estão na tela).
  const versaoDosDados = JSON.stringify(valoresIniciais);

  return (
    <>
      <div className="mt-6 rounded-xl border border-line bg-surface p-6">
        <FormularioCliente key={versaoDosDados} acao={acao} valoresIniciais={valoresIniciais} />
      </div>
      <Suspense fallback={<p className="mt-6 text-muted">Carregando o financeiro…</p>}>
        <FinanceiroDoCliente clienteId={cliente.id} />
      </Suspense>
    </>
  );
}

// Financeiro do cliente (Etapa 5): a soma das obras dele (valor fechado,
// recebido, saldo, vencido e lucro sobre o material) e o saldo de cada obra,
// com link para a ficha. Só leitura; as parcelas são editadas na ficha.
async function FinanceiroDoCliente({ clienteId }: { clienteId: string }) {
  const obras = await listarObrasDoCliente(clienteId);
  if (obras.length === 0) return null;
  const hoje = hojeEmSaoPaulo(new Date());
  const visao = montarVisaoFinanceira(await carregarObrasFinanceiras(obras, "/clientes/[id]/editar"), hoje);
  const { totais } = visao;
  const resumoPorObra = new Map(visao.saldoPorObra.map((item) => [item.obraId, item.resumo]));
  const semValor = textoComprasSemValor(totais.comprasSemValor);

  return (
    <section aria-labelledby="titulo-financeiro-cliente" className="mt-6 rounded-xl border border-line bg-surface p-6">
      <h2 id="titulo-financeiro-cliente" className="text-xl font-semibold">
        Financeiro
      </h2>
      <dl className="mt-2 divide-y divide-line text-sm">
        <Linha rotulo="Valor fechado">{formatarCentavos(totais.valorFechado)}</Linha>
        <Linha rotulo="Recebido">{formatarCentavos(totais.recebido)}</Linha>
        <Linha rotulo="Saldo a receber" destaque>
          {formatarCentavos(totais.saldoAReceber)}
        </Linha>
        {totais.recebidoAMais > 0 && (
          <Linha rotulo="Recebido a mais">
            <span className="font-semibold text-warning-text">{formatarCentavos(totais.recebidoAMais)}</span>
          </Linha>
        )}
        {totais.vencidas.quantidade > 0 && (
          <Linha rotulo="Vencido">
            <span className="text-danger">{formatarCentavos(totais.vencidas.total)}</span>
          </Linha>
        )}
        <Linha rotulo="Lucro sobre o material">{formatarCentavos(totais.lucroMaterial)}</Linha>
      </dl>
      <p className="mt-1 text-xs text-muted">Valor fechado − compras. Não inclui mão de obra, instalação nem impostos.</p>
      {semValor && (
        <p className="mt-2 flex items-start gap-2 text-sm text-warning-text">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
          Lucro incompleto: {semValor}.
        </p>
      )}

      <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-muted">Obras</h3>
      <ul className="mt-2 divide-y divide-line border-t border-line">
        {obras.map((obra) => (
          <li key={obra.id}>
            <Link
              href={hrefDaAba(obra.id, "financeiro")}
              className="flex items-start gap-3 py-3 text-sm transition-colors duration-150 hover:text-bronze-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
            >
              <span className="min-w-0 flex-1 break-words">{obra.endereco}</span>
              <span className="shrink-0 text-right tabular-nums">
                <SaldoDaObra resumo={resumoPorObra.get(obra.id)} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Saldo de uma obra na lista do cliente: a receber, recebido a mais ou quitada
// (a obra não está no saldoPorObra quando o saldo é 0 e nada veio a mais).
function SaldoDaObra({ resumo }: { resumo: ResumoFinanceiro | undefined }) {
  if (resumo && resumo.saldoAReceber > 0) {
    return (
      <>
        <span className="font-semibold">{formatarCentavos(resumo.saldoAReceber)}</span>
        <span className="block text-muted">a receber</span>
      </>
    );
  }
  if (resumo && resumo.recebidoAMais > 0) {
    return (
      <>
        <span className="font-semibold text-warning-text">{formatarCentavos(resumo.recebidoAMais)}</span>
        <span className="block text-muted">recebido a mais</span>
      </>
    );
  }
  return <span className="text-muted">Quitada</span>;
}

function Linha({ rotulo, destaque, children }: { rotulo: string; destaque?: boolean; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-muted">{rotulo}</dt>
      <dd className={`text-right tabular-nums ${destaque ? "font-semibold" : ""}`}>{children}</dd>
    </div>
  );
}
