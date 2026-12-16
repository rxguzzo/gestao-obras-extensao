import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listarClientes } from "@/lib/clientes/dados";
import { listarComprasDaObra } from "@/lib/compras/dados";
import { listarParcelasDaObra } from "@/lib/financeiro/dados";
import { imagemDaObra } from "@/lib/fotos/capa";
import { assinarCaminhos, listarFotosDaObra, miniaturaDaCapa } from "@/lib/fotos/dados";
import { lerFiltroDeEtapa, lerPagina } from "@/lib/fotos/galeria";
import { resumoFinanceiro } from "@/lib/financeiro/parcelas";
import { lerAba } from "@/lib/obras/abas";
import { montarCronograma } from "@/lib/obras/cronograma";
import { buscarObra } from "@/lib/obras/dados";
import { hojeEmSaoPaulo } from "@/lib/obras/datas";
import { compararComPlanejado } from "@/lib/obras/realizado";
import { podeAvancar } from "@/lib/obras/regras-etapa";
import { linhaDoTempo } from "@/lib/obras/linha-do-tempo";
import { resumoDaEntrega } from "@/lib/obras/resumo-ficha";
import { situacaoDaObra } from "@/lib/obras/situacao";
import { valorParaCampo } from "@/lib/obras/valor";
import { atualizarObra } from "../actions";
import { avancarEtapa, corrigirEtapa } from "../actions-etapa";
import { AbasFicha } from "../ficha/abas";
import { CabecalhoFicha } from "../ficha/cabecalho";
import { ComprasFicha } from "../ficha/compras";
import { CronogramaObra } from "../ficha/cronograma";
import { DadosObra } from "../ficha/dados";
import { FinanceiroFicha } from "../ficha/financeiro";
import { AbaFotos } from "../ficha/fotos";
import { BotaoCancelar, Gaveta } from "../ficha/gaveta";
import { FormularioObra } from "../formulario-obra";
import { CorrigirEtapa } from "../formularios-etapa";

export const metadata: Metadata = { title: "Obra · Gestão de Obras" };

// Ficha da obra (Tarefa 6b; DESIGN.md, "Ficha da obra"): o cabeçalho fica
// sempre visível e o resto se divide em quatro abas na URL (?aba=, ver
// lib/obras/abas.ts): Dados da obra (entrega, cliente, linha do tempo e o
// cronograma das compras), Compras e Financeiro (mockups em docs/mockups/ficha)
// e Fotos (Etapa 4, docs/mockups/fotos). A edição dos dados fica numa gaveta (ficha/gaveta.tsx). O endereço antigo /obras/<id>/editar
// redireciona para cá (next.config.ts).
export default function PaginaObra({ params, searchParams }: PageProps<"/obras/[id]">) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 min-[900px]:px-6 min-[900px]:py-8">
      {/* O id da URL (params) só existe na requisição: <Suspense>. */}
      <Suspense fallback={<p className="text-muted">Carregando obra…</p>}>
        <FichaObra params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Faixas de confirmação depois das actions (?salvo=1, ?etapa=1, ?compra=1).
// Só conferimos o "1" e mostramos texto FIXO: o valor do parâmetro nunca
// vai para a tela (qualquer um pode montar um link com eles).
function Faixa({ texto, className = "" }: { texto: string; className?: string }) {
  return (
    <p role="status" className={`rounded-lg border border-success bg-surface p-3 text-sm font-semibold text-success ${className}`}>
      {texto}
    </p>
  );
}

async function FichaObra({ params, searchParams }: PageProps<"/obras/[id]">) {
  const { id } = await params;
  const {
    salvo,
    etapa: parametroEtapa,
    compra: compraMudou,
    financeiro: financeiroMudou,
    fotos: fotosMudaram,
    pagina: parametroPagina,
    adicionada,
    aba: parametroAba,
  } = await searchParams;
  // ?etapa= tem dois usos que não se confundem: "1" é a faixa "Etapa
  // atualizada." (depois de mudar a etapa da obra); um id de etapa é o filtro
  // da aba Fotos (lerFiltroDeEtapa só aceita os 7 ids).
  const etapaMudou = parametroEtapa;
  // Só monta a aba aberta (as outras não vão para o HTML).
  const aba = lerAba(parametroAba);
  // As duas consultas são independentes: Promise.all faz as duas ao mesmo tempo.
  const [obra, clientes] = await Promise.all([buscarObra(id), listarClientes()]);
  // Id em formato inválido ou que não existe: página "não encontrado" (404).
  if (!obra) notFound();

  // As compras são lidas UMA vez e usadas no resumo, no cronograma, na
  // situação, no "falta para avançar" e na seção Compras.
  // (new Date() aqui é seguro: as consultas acima já tornaram esta parte da
  // página "por requisição"; ver criarClienteServidor.)
  // As parcelas (Etapa 5) vêm junto, ao mesmo tempo.
  // A capa (Etapa 4) aparece no cabeçalho e nos cards escuros de todas as abas.
  const [compras, parcelas, caminhoCapa] = await Promise.all([
    listarComprasDaObra(obra.id, obra.dataInicioProducao),
    listarParcelasDaObra(obra.id),
    miniaturaDaCapa(obra.id),
  ]);
  const linkCapa = caminhoCapa ? ((await assinarCaminhos([caminhoCapa])).get(caminhoCapa) ?? null) : null;
  const imagem = imagemDaObra(linkCapa);
  // As fotos só são lidas na aba Fotos.
  const fotos = aba === "fotos" ? await listarFotosDaObra(obra.id) : [];
  const hoje = hojeEmSaoPaulo(new Date());
  const financeiro = resumoFinanceiro({ valorFechado: obra.valorFechado, parcelas, compras, hoje });
  const situacao = situacaoDaObra(obra, compras, hoje);
  // O que falta para avançar, mostrado ANTES do clique. Mesma função que o
  // servidor usa para recusar (lib/obras/regras-etapa.ts).
  const { faltando } = podeAvancar(
    {
      etapa: obra.etapa,
      dataContramarco: obra.dataContramarco,
      dataMedicao: obra.dataMedicao,
      dataInicioProducao: obra.dataInicioProducao,
      dataEntrega: obra.dataEntrega,
    },
    compras,
    hoje,
  );

  // Planejado × realizado (Tarefa 4c-3), com o que está salvo no banco.
  const comparacoes = {
    producao: obra.dataInicioProducaoReal
      ? compararComPlanejado("producao", obra.dataInicioProducaoReal, obra.dataInicioProducao)
      : undefined,
    entrega: obra.dataEntregaReal ? compararComPlanejado("entrega", obra.dataEntregaReal, obra.dataEntrega) : undefined,
  };

  const valoresIniciais = {
    clienteId: obra.clienteId,
    endereco: obra.endereco,
    valor: valorParaCampo(obra.valorFechado),
    dataContramarco: obra.dataContramarco ?? "",
    dataMedicao: obra.dataMedicao ?? "",
    dataInicioProducao: obra.dataInicioProducao ?? "",
    dataEntrega: obra.dataEntrega,
  };
  const valoresRealizados = {
    dataInicioProducaoReal: obra.dataInicioProducaoReal ?? "",
    dataEntregaReal: obra.dataEntregaReal ?? "",
  };
  // Por que a key no formulário? Com o Cache Components, o Next.js esconde a
  // página com o <Activity> do React em vez de desmontá-la, guardando o
  // estado do formulário. Derivada dos dados do banco: se a obra mudou, o
  // formulário recomeça com os dados novos; se nada mudou, um rascunho não
  // salvo é preservado. (Mesmo padrão de antes da gaveta.)
  const versaoDosDados = JSON.stringify({ ...valoresIniciais, ...valoresRealizados, etapa: obra.etapa });

  return (
    <>
      {salvo === "1" && <Faixa texto="Obra salva." className="mb-4" />}
      {etapaMudou === "1" && <Faixa texto="Etapa atualizada." className="mb-4" />}

      <CabecalhoFicha
        nomeCliente={obra.nomeCliente}
        endereco={obra.endereco}
        etapa={obra.etapa}
        situacao={situacao}
        acaoAvancar={avancarEtapa.bind(null, obra.id)}
        faltando={faltando}
        imagem={imagem}
      />

      <AbasFicha obraId={obra.id} ativa={aba} />

      {aba === "dados" && (
        <>
          <DadosObra
            obra={obra}
            // O telefone vem da lista de clientes que a página já carrega (para a gaveta).
            telefone={clientes.find((cliente) => cliente.id === obra.clienteId)?.telefone ?? null}
            entrega={resumoDaEntrega(obra, hoje)}
            linha={linhaDoTempo(obra, hoje)}
            fotoCapa={linkCapa}
          />

          <CronogramaObra cronograma={montarCronograma(obra, compras, hoje)} />
        </>
      )}

      {aba === "compras" && (
        <Suspense fallback={<p className="text-muted">Carregando compras…</p>}>
          <ComprasFicha
            obraId={obra.id}
            etapa={obra.etapa}
            compras={compras}
            inicioProducao={obra.dataInicioProducao}
            hoje={hoje}
            // Parâmetro de URL pode vir repetido (lista); só aceitamos um texto.
            adicionada={typeof adicionada === "string" ? adicionada : undefined}
            aviso={compraMudou === "1" ? <Faixa texto="Compra atualizada." className="mt-3" /> : null}
            fotoCapa={linkCapa}
          />
        </Suspense>
      )}

      {aba === "financeiro" && (
        <FinanceiroFicha
          obraId={obra.id}
          parcelas={parcelas}
          resumo={financeiro}
          hoje={hoje}
          aviso={financeiroMudou === "1" ? <Faixa texto="Financeiro atualizado." className="mt-3" /> : null}
          fotoCapa={linkCapa}
        />
      )}

      {aba === "fotos" && (
        <AbaFotos
          obraId={obra.id}
          etapaAtual={obra.etapa}
          fotos={fotos}
          filtro={lerFiltroDeEtapa(parametroEtapa)}
          pagina={lerPagina(parametroPagina)}
          aviso={fotosMudaram === "1" ? <Faixa texto="Fotos atualizadas." className="mt-4" /> : null}
        />
      )}

      <Gaveta subtitulo={`${obra.nomeCliente} · ${obra.endereco}`}>
        <FormularioObra
          key={versaoDosDados}
          acao={atualizarObra.bind(null, obra.id)}
          clientes={clientes}
          valoresIniciais={valoresIniciais}
          etapa={obra.etapa}
          valoresRealizados={valoresRealizados}
          comparacoes={comparacoes}
          // Obra concluída: só leitura (o Corrigir etapa, abaixo, continua ativo).
          somenteLeitura={obra.etapa === "concluida"}
          semCartao
          rodape={<BotaoCancelar />}
        />
        {/* Separado do "Salvar": é outro formulário (a etapa nunca vai junto com os dados). */}
        <section aria-labelledby="titulo-corrigir" className="mt-8 rounded-xl border border-line p-4">
          <h3 id="titulo-corrigir" className="font-semibold">
            Corrigir etapa
          </h3>
          <p className="mt-1 mb-3 text-sm text-muted">
            Use só para desfazer um clique errado ou reabrir uma obra. Voltar a etapa apaga as datas realizadas das
            etapas desfeitas.
          </p>
          {/* key={etapa}: quando a etapa muda, o select recomeça já marcando a nova. */}
          <CorrigirEtapa key={obra.etapa} acao={corrigirEtapa.bind(null, obra.id)} etapaAtual={obra.etapa} />
        </section>
      </Gaveta>
    </>
  );
}
