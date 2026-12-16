-- Correção apontada pelo Security Advisor do Supabase.
-- Rodar uma única vez no SQL Editor do Supabase.

-- A função public.rls_auto_enable() foi criada pelo recurso "Automatic RLS"
-- do Supabase. Ela é SECURITY DEFINER, ou seja, roda com os poderes de quem a
-- criou (um papel administrativo), não com os de quem a chama.
--
-- Quem dispara essa função é o próprio banco, por meio de um event trigger,
-- sempre que uma tabela nova é criada. Ninguém da API (navegador ou app)
-- precisa chamá-la diretamente. Mesmo assim, por padrão o Postgres dá
-- permissão de EXECUTE a PUBLIC (todo mundo), e o Supabase também concede a
-- anon e authenticated. Isso deixava a função exposta pela API.
--
-- Menor privilégio: retiramos a permissão de executar de todos esses papéis.
-- "public" precisa estar na lista: sem ele, anon e authenticated continuariam
-- herdando a permissão por meio de PUBLIC.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Para conferir depois de rodar (as duas linhas devem devolver false):
-- select has_function_privilege('anon', 'public.rls_auto_enable()', 'execute');
-- select has_function_privilege('authenticated', 'public.rls_auto_enable()', 'execute');
