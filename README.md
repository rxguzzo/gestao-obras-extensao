# Gestão de Obras

Sistema de gestão de obras para uma pequena empresa de esquadrias, feito na **Atividade Extensionista II** do curso de Análise e Desenvolvimento de Sistemas (Uninter), ligado ao **ODS 8** (Trabalho decente e crescimento econômico).

O objetivo é que nenhuma compra, entrega ou compromisso seja esquecido, mesmo com várias obras ao mesmo tempo, no computador e no celular.

> Código publicado para avaliação acadêmica. Todos os dados são fictícios.

## Funcionalidades

- **O que fazer hoje**: a página inicial mostra o que ficou para trás, o que é do dia e as próximas datas.
- **Obras com etapas**: contramarco, medição, planejamento e compras, produção, entrega, instalação e concluída, com regras para avançar.
- **Compras com data calculada**: a data de pedir cada material é calculada pelo início da produção menos o prazo do material (pode ser ajustada à mão).
- **Atrasadas e em risco**: cada obra tem uma situação (no prazo, em risco, atrasada, entregue) com o motivo em texto.
- **Agenda da semana**: medições, inícios de produção, entregas, chegadas de material e parcelas.
- **Fotos das obras**: armazenamento privado, fotos reduzidas no navegador e sem localização (GPS).
- **Financeiro**: parcelas a receber, saldo por obra e cliente, custo de material e "lucro sobre o material".
- **Exportação** de todos os dados em CSV.
- **PWA**: pode ser instalado na tela inicial do celular (sem modo offline).

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Supabase: Postgres, Auth e RLS (Row Level Security)
- Testes com Vitest; lint com ESLint; CI no GitHub Actions

## Como rodar

1. Crie um projeto gratuito no Supabase.
2. No SQL Editor do projeto, rode os arquivos de `supabase/migrations/` em ordem (pelo nome).
3. Ainda no SQL Editor, rode `supabase/seed/demo.sql` (dados fictícios de demonstração).
4. Copie `.env.example` para `.env.local` e preencha com a URL e a chave publishable (anon) do seu projeto (Project Settings → API).
5. Instale e rode:

   ```bash
   npm install
   npm run dev
   ```

6. O acesso é só por convite: no painel do Supabase, em Authentication → Users → Invite user, convide o seu e-mail. Para o link do e-mail abrir a tela de criar senha, configure em Authentication → URL Configuration a Site URL `http://localhost:3000` e, em Authentication → Emails → Templates, use os modelos de `supabase/templates/`.

Outros comandos: `npm test` (testes), `npm run lint` e `npm run build`.

Os comentários do código citam, em alguns pontos, documentos internos do projeto (regras de negócio e guia visual) que não fazem parte desta cópia.

## Autor

Gustavo Guzzo
