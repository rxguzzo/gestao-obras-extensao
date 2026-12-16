"use client";

// Formulários pequenos da seção COMPRAS. Um único componente serve para as
// cinco ações (adicionar, ajustar, voltar ao cálculo, registrar chegada e
// desfazer chegada): muda só a action, os campos ocultos (os valores
// "vistos" da trava), o campo visível (data ou select) e o texto do botão.
// Componente de cliente por causa do useActionState (envio e erro).

import { useActionState } from "react";
import { Botao } from "@/components/botao";
import { classeCampo, classeSelect } from "@/components/campo";
import type { EstadoCompra } from "./actions-compras";

type Acao = (estado: EstadoCompra, formData: FormData) => Promise<EstadoCompra>;

type Props = {
  acao: Acao;
  // id único na página: liga o rótulo ao campo e o erro ao campo.
  id: string;
  rotuloBotao: string;
  variante?: "primario" | "secundario";
  // Campos ocultos: os valores que a pessoa VIU (pré-condição da trava).
  ocultos?: Record<string, string>;
  // Campo visível (opcional): uma data ou um select.
  data?: { rotulo: string; valorInicial: string };
  select?: { rotulo: string; opcoes: { valor: string; texto: string }[] };
  // Valor em reais (Etapa 5: valor da compra; vazio = sem valor).
  valor?: { rotulo: string; valorInicial: string };
};

const SEM_ERRO: EstadoCompra = { erro: null };

export function FormularioCompra({ acao, id, rotuloBotao, variante = "primario", ocultos, data, select, valor }: Props) {
  const [estado, acaoDoForm, enviando] = useActionState(acao, SEM_ERRO);
  const idErro = `erro-${id}`;
  const aria = estado.erro ? { "aria-invalid": true, "aria-describedby": idErro } : {};

  return (
    <form action={acaoDoForm} noValidate className="flex flex-col gap-2">
      {ocultos &&
        Object.entries(ocultos).map(([nome, valor]) => <input key={nome} type="hidden" name={nome} value={valor} />)}

      {/* Celular: campo e botão um embaixo do outro, largura total.
          A partir de 640px: na mesma linha. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {data && (
          <>
            {/* Rótulo só para leitor de tela: o card já mostra o contexto. */}
            <label htmlFor={id} className="sr-only">
              {data.rotulo}
            </label>
            <input
              id={id}
              name="data"
              type="date"
              defaultValue={data.valorInicial}
              {...aria}
              className={`${classeCampo} tabular-nums sm:w-auto`}
            />
          </>
        )}
        {valor && (
          <>
            <label htmlFor={id} className="sr-only">
              {valor.rotulo}
            </label>
            <input
              id={id}
              name="valor"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              defaultValue={valor.valorInicial}
              {...aria}
              className={`${classeCampo} tabular-nums sm:w-40`}
            />
          </>
        )}
        {select && (
          <>
            <label htmlFor={id} className="sr-only">
              {select.rotulo}
            </label>
            <select id={id} name="materialId" defaultValue="" {...aria} className={`${classeSelect} sm:w-auto sm:min-w-56`}>
              <option value="" disabled>
                Escolha o material
              </option>
              {select.opcoes.map((opcao) => (
                <option key={opcao.valor} value={opcao.valor}>
                  {opcao.texto}
                </option>
              ))}
            </select>
          </>
        )}
        <Botao type="submit" variante={variante} disabled={enviando} className="w-full sm:w-auto">
          {enviando ? "Salvando…" : rotuloBotao}
        </Botao>
      </div>

      {estado.erro && (
        <p id={idErro} role="alert" className="text-sm font-semibold text-danger">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
