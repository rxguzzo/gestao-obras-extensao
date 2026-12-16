import type { Metadata } from "next";
import { classeBotao } from "@/components/botao";
import { IconeBaixar } from "@/components/icones";
import type { Conjunto } from "@/lib/exportar/conjuntos";

export const metadata: Metadata = { title: "Exportar dados · Gestão de Obras" };

// Exportação de todos os dados em planilha (Etapa 1). Uma planilha por
// cadastro; cada botão baixa o CSV gerado na hora por
// app/(sistema)/exportar/[conjunto]/route.ts. A página em si não lê o banco.

const PLANILHAS: { conjunto: Conjunto; titulo: string; descricao: string }[] = [
  { conjunto: "clientes", titulo: "Clientes", descricao: "Nome, telefone, observações e data do cadastro." },
  {
    conjunto: "obras",
    titulo: "Obras",
    descricao: "Todas as obras, também as concluídas: cliente, endereço, valor fechado, etapa, situação e datas.",
  },
  {
    conjunto: "compras",
    titulo: "Compras",
    descricao: "Uma linha por compra: obra, material, prazo, data de iniciar, pedido, chegada, estado e valor.",
  },
  {
    conjunto: "parcelas",
    titulo: "Parcelas",
    descricao: "Uma linha por parcela a receber: obra, valor, vencimento, data do recebimento e estado.",
  },
  { conjunto: "materiais", titulo: "Materiais", descricao: "Nome e prazo de cada material." },
];

export default function PaginaExportar() {
  return (
    <main className="mx-auto w-full max-w-[960px] flex-1 px-4 py-8 min-[900px]:px-6">
      <h1 className="text-[28px] font-semibold">Exportar dados</h1>
      <p className="mt-2 max-w-[640px] text-muted">
        Baixe uma planilha de cada cadastro, com todos os dados do sistema. Os arquivos abrem direto no Excel. Eles
        têm nomes e telefones de clientes: guarde com cuidado.
      </p>

      <ul className="mt-6 grid gap-4 min-[640px]:grid-cols-2">
        {PLANILHAS.map((planilha) => (
          <li key={planilha.conjunto} className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6">
            <div className="flex-1">
              <h2 className="text-xl font-semibold">{planilha.titulo}</h2>
              <p className="mt-1 text-sm text-muted">{planilha.descricao}</p>
            </div>
            {/* <a> comum (e não o Link do Next.js): é um arquivo, não uma
                página. O Link tentaria pré-carregar o endereço, o que geraria
                a planilha sem ninguém pedir. Sem o atributo "download": quem
                faz baixar é o Content-Disposition da rota; assim, um erro
                (mensagem em português) ou uma sessão expirada (tela de login)
                aparecem como página, e não como um arquivo estranho. */}
            <a href={`/exportar/${planilha.conjunto}`} className={classeBotao("secundario", "self-start")}>
              <IconeBaixar />
              Baixar CSV<span className="sr-only"> de {planilha.titulo.toLowerCase()}</span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
