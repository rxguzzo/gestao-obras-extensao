import type { ReactNode } from "react";
import { classeBotao } from "@/components/botao";
import { CardDestaque, CardNumero, Selo, TABELA, TituloSecao, type Tom } from "@/components/financeiro";
import {
  IconeAlerta,
  IconeCarteira,
  IconeCheckCirculo,
  IconeDesfazer,
  IconeEtiqueta,
  IconeFinanceiro,
  IconeInfo,
  IconeLixeira,
  IconeLista,
  IconeMais,
  IconeMoedas,
} from "@/components/icones";
import { decimalDeCentavos, centavosDeDecimal, formatarCentavos } from "@/lib/financeiro/dinheiro";
import {
  estadoDaParcela,
  rotuloDaParcela,
  textoDiferencaParcelas,
  type EstadoParcela,
  type Parcela,
  type ResumoFinanceiro,
} from "@/lib/financeiro/parcelas";
import { MenuMais, OpcaoMenu as Opcao } from "@/components/menu-mais";
import { ComposicaoDoValor } from "./composicao";
import { formatarData } from "@/lib/obras/datas";
import { valorParaCampo } from "@/lib/obras/valor";
import {
  adicionarParcela,
  desfazerRecebimento,
  editarParcela,
  excluirParcela,
  registrarRecebimento,
  registrarRecebimentoHoje,
} from "../actions-parcelas";
import { FormularioParcela } from "../formularios-parcela";

// Seção "Financeiro da obra" da ficha (Etapa 5), pelo mockup aprovado
// docs/mockups/etapa5/04-ficha-da-obra-financeiro.png (DESIGN.md, "Etapa 5 —
// referência visual aprovada"):
// - aviso (não bloqueia) quando a soma das parcelas ≠ valor fechado;
// - cards: valor fechado (escuro, com foto real), recebido, saldo a receber
//   e, só quando existe, o recebido a mais;
// - no celular (< 700px), o resumo vira uma lista compacta no lugar dos cards;
// - tabela das parcelas: a próxima ação à vista ("Registrar recebimento" nas
//   não recebidas) e o resto no menu ⋯ (editar, recebida em outra data,
//   desfazer recebimento, excluir só as não recebidas, com confirmação);
//   parcela recebida: só o ⋯;
// - custo de material e "Lucro sobre o material" só na composição do valor
//   fechado (ComposicaoDoValor), com os percentuais e o aviso de compras sem
//   valor: os cards repetidos embaixo saíram (09/12/2026).
// As parcelas continuam editáveis com a obra concluída (o pagamento costuma
// vir depois da entrega).

type Props = {
  obraId: string;
  parcelas: Parcela[]; // já em ordem de vencimento
  resumo: ResumoFinanceiro;
  hoje: string;
  aviso?: ReactNode; // faixa "Financeiro atualizado." (a página lê o ?financeiro=1)
  fotoCapa: string | null; // miniatura da capa (link assinado) ou null
};

// Mesmos tons do resto do sistema: vencida em danger (dinheiro atrasado),
// vence hoje em warning, recebida em success, a vencer neutro (ainda não
// pede atenção; no mockup também é amarelo, ver o PR).
const TOM_PARCELA: Record<EstadoParcela, Tom> = {
  recebida: "sucesso",
  vencida: "perigo",
  vence_hoje: "aviso",
  a_vencer: "neutro",
};

// Painel que abre embaixo do botão: no desktop flutua (alinhado à direita);
// no celular entra no fluxo, na largura toda, para nunca sair da tela.
const PAINEL =
  "mt-2 flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 text-left shadow-lg min-[900px]:absolute min-[900px]:right-0 min-[900px]:z-20 min-[900px]:w-[22rem]";

export function FinanceiroFicha({ obraId, parcelas, resumo, hoje, aviso, fotoCapa }: Props) {
  const diferenca = textoDiferencaParcelas(resumo.diferencaParcelas, resumo.somaParcelas);

  return (
    // id="financeiro": as actions e os links do /financeiro voltam para cá.
    <section id="financeiro" aria-labelledby="titulo-financeiro" className="scroll-mt-6 flex flex-col gap-6">
      <div className="rounded-xl border border-line bg-surface pb-5">
        <TituloSecao
          id="titulo-financeiro"
          icone={<IconeFinanceiro />}
          titulo="Financeiro da obra"
          subtitulo="Controle de parcelas, recebimentos e resultado da obra."
          direita={diferenca && <AvisoSoma>{diferenca}</AvisoSoma>}
        />
        {aviso && <div className="px-4 min-[900px]:px-6">{aviso}</div>}

        {/* O card escuro é mais largo (o título e a explicação não quebram); sem
            "Recebido a mais", 3 colunas em vez de deixar uma vazia. */}
        <div
          className={`mt-5 grid gap-4 px-4 min-[700px]:grid-cols-2 min-[900px]:px-6 ${
            resumo.recebidoAMais > 0 ? "min-[1200px]:grid-cols-[1.4fr_1fr_1fr_1fr]" : "min-[1200px]:grid-cols-[1.4fr_1fr_1fr]"
          }`}
        >
          <CardDestaque
            icone={<IconeEtiqueta />}
            titulo="Valor fechado"
            explicacao="Valor total do contrato da obra"
            valor={formatarCentavos(resumo.valorFechado)}
            foto={fotoCapa}
          />
          {/* No celular (< 700px), só o card escuro fica; o resto vai para a
              lista compacta logo abaixo (mais curta que 3 cards empilhados). */}
          <div className="max-[699px]:hidden min-[700px]:contents">
          <CardNumero
            icone={<IconeMoedas />}
            titulo="Recebido"
            explicacao="Total já recebido"
            valor={formatarCentavos(resumo.recebido)}
            tom="sucesso"
          />
          <CardNumero
            icone={<IconeCarteira />}
            titulo="Saldo a receber"
            explicacao="Valor fechado − recebido"
            valor={formatarCentavos(resumo.saldoAReceber)}
            tom={resumo.saldoAReceber > 0 ? "perigo" : "neutro"}
            rodape={
              resumo.vencidas.quantidade > 0 && (
                <p className="mt-1 text-sm font-semibold text-danger tabular-nums">
                  {formatarCentavos(resumo.vencidas.total)} vencido
                </p>
              )
            }
          />
          {/* Só quando existe (decisão de projeto, 08/12/2026). */}
          {resumo.recebidoAMais > 0 && (
            <CardNumero
              icone={<IconeInfo />}
              titulo="Recebido a mais"
              explicacao="Recebido acima do valor fechado"
              valor={formatarCentavos(resumo.recebidoAMais)}
              tom="aviso"
            />
          )}
          </div>
        </div>

        <ResumoCompacto resumo={resumo} />

        <ComposicaoDoValor obraId={obraId} resumo={resumo} />

        <div className="mt-8">
          <TituloSecao
            id="titulo-parcelas"
            icone={<IconeLista />}
            titulo="Parcelas da obra"
            subtitulo="Todas as parcelas do contrato, com status e ações."
            direita={<AdicionarParcela obraId={obraId} resumo={resumo} quantidade={parcelas.length} />}
          />
        </div>

        {parcelas.length === 0 ? (
          <p className="mt-4 px-4 text-sm text-muted min-[900px]:px-6">
            Nenhuma parcela cadastrada. Use “Adicionar parcela” para lançar as parcelas do contrato.
          </p>
        ) : (
          <div className="mt-4 min-[900px]:px-6">
            <table aria-labelledby="titulo-parcelas" className={TABELA.tabela}>
              <thead className={TABELA.cabecalho}>
                <tr>
                  <th scope="col" className={`${TABELA.th} min-[900px]:rounded-l-lg`}>
                    Parcela
                  </th>
                  <th scope="col" className={TABELA.th}>
                    Vencimento
                  </th>
                  <th scope="col" className={`${TABELA.th} ${TABELA.thDinheiro}`}>
                    Valor
                  </th>
                  <th scope="col" className={TABELA.th}>
                    Status
                  </th>
                  <th scope="col" className={`${TABELA.th} min-[900px]:rounded-r-lg`}>
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody>
                {parcelas.map((parcela, i) => (
                  // key derivada dos dados: depois de salvar, a linha é
                  // recriada e os painéis voltam fechados (<Activity>).
                  <LinhaParcela
                    key={JSON.stringify(parcela)}
                    obraId={obraId}
                    parcela={parcela}
                    numero={`${i + 1}/${parcelas.length}`}
                    hoje={hoje}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {parcelas.length > 0 && (
          <div className="mt-4 px-4 min-[900px]:px-6">
            <dl className="flex flex-col gap-x-6 gap-y-1 rounded-lg bg-bg px-4 py-3 text-sm min-[600px]:flex-row min-[600px]:flex-wrap">
              <div className="flex gap-2">
                <dt>Total das parcelas:</dt>
                <dd className="font-bold whitespace-nowrap tabular-nums">{formatarCentavos(resumo.somaParcelas)}</dd>
              </div>
              <div className="flex gap-2">
                <dt>Diferença para o valor fechado:</dt>
                <dd
                  className={`font-bold whitespace-nowrap tabular-nums ${
                    resumo.diferencaParcelas === 0 ? "" : "text-warning-text"
                  }`}
                >
                  {textoDaDiferenca(resumo.diferencaParcelas)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </section>
  );
}

// "faltam R$ X" / "passam R$ X" / "R$ 0,00": a diferença com o sentido em
// texto (não só pelo sinal).
function textoDaDiferenca(diferenca: number): string {
  if (diferenca === 0) return formatarCentavos(0);
  return diferenca > 0 ? `faltam ${formatarCentavos(diferenca)}` : `passam ${formatarCentavos(-diferenca)}`;
}

// Aviso no topo da seção (não bloqueia): estilo warning do DESIGN.md (o
// mockup usa vermelho; aqui vermelho é só para atraso e erro).
function AvisoSoma({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 self-start rounded-lg bg-warning/15 px-3 py-2 text-sm font-semibold text-warning-text min-[900px]:max-w-[26rem]">
      <IconeAlerta className="mt-0.5 size-4 shrink-0" />
      <span>Aviso: {children}</span>
    </p>
  );
}

// "+ Adicionar parcela": abre o formulário num painel. O valor vem sugerido
// com o que falta para as parcelas somarem o valor fechado.
function AdicionarParcela({ obraId, resumo, quantidade }: { obraId: string; resumo: ResumoFinanceiro; quantidade: number }) {
  return (
    // key: depois de adicionar, o painel recomeça fechado e com a sugestão
    // atualizada (uma parcela a mais ou o valor fechado mudou).
    <details key={`${quantidade}-${resumo.valorFechado}-${resumo.diferencaParcelas}`} className="relative self-start">
      <summary className={`${classeBotao("primario")} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        <IconeMais />
        Adicionar parcela
      </summary>
      <div className={PAINEL}>
        <p className="text-sm font-semibold">Nova parcela</p>
        <FormularioParcela
          acao={adicionarParcela.bind(null, obraId)}
          id="adicionar-parcela"
          rotuloBotao="Adicionar parcela"
          parcela={{ valor: sugestaoDeValor(resumo), vencimento: "" }}
        />
      </div>
    </details>
  );
}

// Sugere o que falta para as parcelas somarem o valor fechado (a pessoa muda
// se quiser). Nada quando já bate ou passa.
function sugestaoDeValor(resumo: ResumoFinanceiro): string {
  return resumo.diferencaParcelas > 0 ? valorParaCampo(decimalDeCentavos(resumo.diferencaParcelas)) : "";
}

// Linha da parcela. Desktop: tabela comum. Celular (< 900px): uma linha
// compacta por parcela (mockup aprovado), com grid-template-areas (as
// células continuam sendo as da tabela, para o leitor de tela):
//   Parc. 1/3   R$ 16.200,00   [✓ Receber] [⋯]
//   Venc. 02/01/2027        ● A vencer (25 dias)
// Medido em 375px: número, vencimento, valor, selo, "✓ Receber" e ⋯ não
// cabem lado a lado com texto legível; por isso o vencimento e o selo ficam
// na segunda linha (o selo embaixo das ações), e "Parcela" vira "Parc.".
const LINHA_PARCELA =
  "border-b border-line last:border-b-0 max-[899px]:grid max-[899px]:items-center max-[899px]:gap-x-2 max-[899px]:gap-y-0.5 max-[899px]:px-3 max-[899px]:py-3 " +
  "max-[899px]:grid-cols-[auto_minmax(0,1fr)_auto] max-[899px]:[grid-template-areas:'num_valor_acoes'_'venc_venc_selo']";
const CELULA =
  "px-3 py-2.5 align-middle first:pl-4 last:pr-4 min-[900px]:first:pl-6 min-[900px]:last:pr-6 max-[899px]:p-0 max-[899px]:first:pl-0 max-[899px]:last:pr-0";

function LinhaParcela({ obraId, parcela, numero, hoje }: { obraId: string; parcela: Parcela; numero: string; hoje: string }) {
  const estado = estadoDaParcela(parcela, hoje);
  const valor = formatarCentavos(centavosDeDecimal(parcela.valor));
  const descricao = `parcela ${numero} de ${valor}, vencimento ${formatarData(parcela.vencimento)}`;
  const travaValor = { valorVisto: parcela.valor, vencimentoVisto: parcela.vencimento };

  return (
    <tr className={LINHA_PARCELA}>
      <td className={`${CELULA} font-semibold whitespace-nowrap max-[899px]:[grid-area:num]`}>
        <span aria-hidden="true" className="min-[900px]:hidden">
          Parc.{" "}
        </span>
        <span className="max-[899px]:sr-only">Parcela </span>
        {numero}
      </td>
      <td className={`${CELULA} whitespace-nowrap tabular-nums max-[899px]:[grid-area:venc] max-[899px]:text-xs max-[899px]:text-muted`}>
        <span className="min-[900px]:hidden">Venc. </span>
        {formatarData(parcela.vencimento)}
      </td>
      <td className={`${CELULA} text-right font-semibold whitespace-nowrap tabular-nums max-[899px]:[grid-area:valor] max-[899px]:text-left`}>
        {valor}
      </td>
      <td className={`${CELULA} max-[899px]:[grid-area:selo] max-[899px]:justify-self-end max-[899px]:text-right`}>
        {/* No celular, o selo fica menor (texto 12px) para caber na linha. */}
        <span className="max-[899px]:[&>span]:px-2 max-[899px]:[&>span]:py-0.5 max-[899px]:[&>span]:text-xs">
          <Selo tom={TOM_PARCELA[estado]}>{rotuloDaParcela(parcela, hoje)}</Selo>
        </span>
        {parcela.recebidaEm && (
          <span className="mt-0.5 block text-xs text-muted tabular-nums">em {formatarData(parcela.recebidaEm)}</span>
        )}
      </td>
      <td className={`${CELULA} max-[899px]:[grid-area:acoes]`}>
        {/* A próxima ação à vista; o resto no ⋯. Recebida: só o ⋯. */}
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {!parcela.recebidaEm && (
            <FormularioParcela
              acao={registrarRecebimentoHoje.bind(null, obraId, parcela.id)}
              id={`recebida-${parcela.id}`}
              rotuloBotao="Registrar recebimento"
              rotuloCurto="Receber"
              rotuloAcessivel={`Registrar recebimento da parcela ${numero}`}
              icone={<IconeCheckCirculo />}
              classeBotao="whitespace-nowrap max-[899px]:px-2.5"
              ocultos={{ recebidaVista: "" }}
            />
          )}
          <MenuParcela obraId={obraId} parcela={parcela} valor={valor} descricao={descricao} travaValor={travaValor} />
        </div>
      </td>
    </tr>
  );
}

// Menu ⋯ da parcela (components/menu-mais.tsx, o mesmo das compras): editar
// valor e vencimento, a data do recebimento (outra data que não hoje, ou a
// correção de um recebimento já registrado), desfazer o recebimento e excluir
// (só a não recebida; o painel já é a confirmação).
function MenuParcela({
  obraId,
  parcela,
  valor,
  descricao,
  travaValor,
}: {
  obraId: string;
  parcela: Parcela;
  valor: string;
  descricao: string;
  travaValor: { valorVisto: string; vencimentoVisto: string };
}) {
  // Editar trava também pelo recebimento visto (ver editarParcela).
  const travaEdicao = { ...travaValor, recebidaVista: parcela.recebidaEm ?? "" };
  return (
    // O ⋯ fica no fim da linha: o painel abre para a esquerda e cabe na tela.
    <MenuMais rotulo={`Mais ações: ${descricao}`}>
        <Opcao titulo="Editar parcela">
          <FormularioParcela
            acao={editarParcela.bind(null, obraId, parcela.id)}
            id={`editar-${parcela.id}`}
            rotuloBotao="Salvar parcela"
            ocultos={travaEdicao}
            parcela={{ valor: valorParaCampo(parcela.valor), vencimento: parcela.vencimento }}
          />
          <p className="text-xs text-muted">Pagamento parcial: diminua o valor desta parcela e adicione outra com o restante.</p>
        </Opcao>
        <Opcao titulo={parcela.recebidaEm ? "Corrigir recebimento" : "Recebida em outra data"}>
          <FormularioParcela
            acao={registrarRecebimento.bind(null, obraId, parcela.id)}
            id={`recebimento-${parcela.id}`}
            rotuloBotao="Salvar recebimento"
            variante="secundario"
            classeBotao="whitespace-nowrap"
            ocultos={{ recebidaVista: parcela.recebidaEm ?? "" }}
            data={{ rotulo: `Data do recebimento da parcela de ${valor}`, valorInicial: parcela.recebidaEm ?? "" }}
          />
        </Opcao>
        {parcela.recebidaEm ? (
          <Opcao titulo="Desfazer recebimento">
            <FormularioParcela
              acao={desfazerRecebimento.bind(null, obraId, parcela.id)}
              id={`desfazer-${parcela.id}`}
              rotuloBotao="Desfazer recebimento"
              variante="secundario"
              icone={<IconeDesfazer />}
              classeBotao="whitespace-nowrap"
              ocultos={{ recebidaVista: parcela.recebidaEm }}
            />
          </Opcao>
        ) : (
          <Opcao titulo="Excluir parcela">
            <p className="text-sm">
              Excluir a <strong>{descricao}</strong>? Isso não pode ser desfeito.
            </p>
            <FormularioParcela
              acao={excluirParcela.bind(null, obraId, parcela.id)}
              id={`excluir-${parcela.id}`}
              rotuloBotao="Excluir parcela"
              variante="secundario"
              icone={<IconeLixeira />}
              classeBotao="text-danger!"
              ocultos={travaValor}
            />
          </Opcao>
        )}
    </MenuMais>
  );
}

// Resumo no celular (< 700px): o card escuro fica só para o valor fechado
// (mockup aprovado); recebido, saldo e recebido a mais viram esta lista
// compacta no lugar dos cards (sem ocupar uma tela inteira antes das parcelas).
function ResumoCompacto({ resumo }: { resumo: ResumoFinanceiro }) {
  const linha = "flex items-baseline justify-between gap-3 border-t border-line py-2.5 first:border-t-0";
  const numero = "font-bold whitespace-nowrap tabular-nums";
  return (
    <dl className="mx-4 mt-3 rounded-xl border border-line px-4 py-1 text-sm min-[700px]:hidden">
      <div className={linha}>
        <dt>Recebido</dt>
        <dd className={`${numero} text-success`}>{formatarCentavos(resumo.recebido)}</dd>
      </div>
      <div className={linha}>
        <dt>Saldo a receber</dt>
        <dd className={`${numero} text-right ${resumo.saldoAReceber > 0 ? "text-danger" : ""}`}>
          {formatarCentavos(resumo.saldoAReceber)}
          {resumo.vencidas.quantidade > 0 && (
            <span className="block text-xs font-semibold">{formatarCentavos(resumo.vencidas.total)} vencido</span>
          )}
        </dd>
      </div>
      {resumo.recebidoAMais > 0 && (
        <div className={linha}>
          <dt>Recebido a mais</dt>
          <dd className={`${numero} text-warning-text`}>{formatarCentavos(resumo.recebidoAMais)}</dd>
        </div>
      )}
    </dl>
  );
}

