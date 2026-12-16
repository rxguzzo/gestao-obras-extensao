-- Etapa 5: parcela RECEBIDA não pode ser excluída, nem por uma chamada
-- direta à API (decisão de projeto, 08/12/2026). Para excluir, primeiro
-- desfaz o recebimento. O app já recusava ("Desfaça o recebimento antes de
-- excluir a parcela."); agora o banco também.
--
-- Com RLS, o delete de uma linha que não passa no "using" não dá erro: ele
-- simplesmente não apaga nada (0 linhas). O app trata as 0 linhas como
-- "alterada por outra pessoa".
--
-- Rodar no SQL Editor do DESENVOLVIMENTO depois de 20261208150000_financeiro.sql
-- (e, na implantação, na produção, na mesma ordem).

drop policy "logados podem excluir parcelas" on public.parcelas;

create policy "logados podem excluir parcelas nao recebidas"
  on public.parcelas for delete
  to authenticated
  using (recebida_em is null);
