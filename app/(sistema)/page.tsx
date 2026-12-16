import { Suspense } from "react";
import { horaEmSaoPaulo, saudacaoDoHorario } from "@/lib/auth/saudacao";
import { obterUsuario } from "@/lib/auth/usuario";
import { listarComprasPorObra } from "@/lib/compras/dados";
import { listarParcelasPorObra } from "@/lib/financeiro/dados";
import { listarObras } from "@/lib/obras/dados";
import { dataPorExtenso, hojeEmSaoPaulo } from "@/lib/obras/datas";
import { montarPainel } from "@/lib/painel/montar";
import { PainelInicio } from "./painel";

// Página inicial: saudação e o painel (Tarefas 5b e 6a). O menu e a barra
// do topo (com a busca e o "Nova obra") vêm de (sistema)/layout.tsx.
//
// Por que <Suspense>? Com o Cache Components (ligado no next.config.ts),
// tudo o que é fixo é pré-montado no build e aparece na hora. O que depende
// da sessão (o nome), do relógio (a saudação) ou do banco (o painel) é
// calculado a cada acesso; ler os cookies fora de um <Suspense> é erro de
// build nessa configuração.
export default function PaginaInicial() {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 min-[900px]:px-6">
      <Suspense fallback={<h1 className="text-[28px] font-semibold">Olá!</h1>}>
        <Saudacao />
      </Suspense>

      <Suspense fallback={<p className="mt-8 text-muted">Carregando o painel…</p>}>
        <Painel />
      </Suspense>
    </main>
  );
}

// "Bom dia, Carlos" (pelo horário de São Paulo) e a data ao lado. O nome
// vem do user_metadata; sem nome, "Bom dia!". O e-mail nunca aparece aqui.
async function Saudacao() {
  const { nome } = await obterUsuario();
  // new Date() aqui é seguro: obterUsuario já tornou esta parte da página
  // "por requisição" (ver criarClienteServidor).
  const agora = new Date();
  return (
    <div className="flex flex-col gap-1 min-[900px]:flex-row min-[900px]:items-baseline min-[900px]:justify-between min-[900px]:gap-4">
      <h1 className="break-words text-[28px] font-semibold">{saudacaoDoHorario(horaEmSaoPaulo(agora), nome)}</h1>
      <p className="text-muted">{dataPorExtenso(hojeEmSaoPaulo(agora))}</p>
    </div>
  );
}

// Duas consultas no total: as obras e, depois, as compras de todas elas
// numa ida só (listarComprasPorObra; sem uma consulta por obra). As obras
// concluídas já foram entregues e não entram no painel, então nem buscamos
// as compras delas. Os números dos cards de resumo saem do mesmo
// montarPainel (sem consulta nova). Os logs dessas funções registram só
// ids e códigos de erro, nunca nome de cliente ou endereço.
//
// Etapa 5: mais uma consulta, as parcelas de TODAS as obras (também as
// concluídas: o pagamento costuma vir depois da entrega), em paralelo com
// as compras.
async function Painel() {
  const { emAndamento, concluidas } = await listarObras();
  const todas = [...emAndamento, ...concluidas];
  const [comprasPorObra, parcelasPorObra] = await Promise.all([
    listarComprasPorObra(emAndamento),
    listarParcelasPorObra(
      todas.map((obra) => obra.id),
      "/",
    ),
  ]);
  const parcelas = todas.flatMap((obra) =>
    (parcelasPorObra.get(obra.id) ?? []).map((parcela) => ({
      parcelaId: parcela.id,
      obraId: obra.id,
      cliente: obra.nomeCliente,
      endereco: obra.endereco,
      valor: parcela.valor,
      vencimento: parcela.vencimento,
      recebidaEm: parcela.recebidaEm,
    })),
  );
  const hoje = hojeEmSaoPaulo(new Date());
  return <PainelInicio painel={montarPainel(emAndamento, comprasPorObra, hoje, parcelas)} />;
}
