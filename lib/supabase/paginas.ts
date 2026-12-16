// Busca uma lista inteira em páginas.
//
// Por quê: o Supabase devolve no máximo 1.000 linhas por consulta (o "max
// rows" do projeto). Sem paginar, a 1.001ª obra (ou cliente, ou compra)
// simplesmente não apareceria, sem erro nenhum. Aqui pedimos de 1.000 em
// 1.000 com .range(de, ate) até vir uma página incompleta.
//
// Cuidados de quem usa:
// - A consulta precisa de uma ordem ESTÁVEL (termine com .order("id")): sem
//   ordem, o banco pode devolver as linhas em outra sequência em cada página,
//   e uma linha poderia aparecer duas vezes ou sumir.
// - LINHAS_POR_PAGINA não pode passar do "max rows" do projeto (1.000 no
//   Supabase). Se fosse maior, uma página "cheia" viria com menos linhas e a
//   busca pararia cedo.
// - Páginas por posição (offset), sem "foto" do banco: se alguém cadastrar
//   ou apagar uma linha entre duas páginas, uma linha pode repetir ou faltar.
//   Com 2 usuários e poucas linhas é desprezível; se um dia importar,
//   trocar por paginação pela chave (id > último id).
// Função pura quanto ao banco: recebe quem busca uma página, então os testes
// usam um buscador falso.

export const LINHAS_POR_PAGINA = 1000;

type Pagina<T, E> = { data: T[] | null; error: E | null };

export async function buscarTodasAsLinhas<T, E>(
  buscarPagina: (de: number, ate: number) => PromiseLike<Pagina<T, E>>,
): Promise<{ data: T[]; error: null } | { data: null; error: E }> {
  const todas: T[] = [];
  for (let de = 0; ; de += LINHAS_POR_PAGINA) {
    // .range() do Supabase inclui os dois limites: 0–999 são 1.000 linhas.
    const { data, error } = await buscarPagina(de, de + LINHAS_POR_PAGINA - 1);
    // Um erro no meio descarta tudo: uma lista pela metade pareceria
    // completa (ex.: um cliente "sumido" na exportação).
    if (error) return { data: null, error };
    const pagina = data ?? [];
    todas.push(...pagina);
    if (pagina.length < LINHAS_POR_PAGINA) return { data: todas, error: null };
  }
}
