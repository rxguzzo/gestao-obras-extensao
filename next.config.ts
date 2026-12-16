import type { NextConfig } from "next";

// Cabeçalhos de segurança básicos, enviados em TODAS as respostas.
const cabecalhosDeSeguranca = [
  // Impede o navegador de "adivinhar" o tipo de um arquivo diferente do
  // informado pelo servidor (ex.: tratar um texto enviado como se fosse script).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Ao clicar num link para outro site, ele recebe só o domínio de origem
  // (ex.: https://sistema...), nunca o caminho completo da página.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Proíbe que o sistema seja aberto dentro de um <iframe> de outro site,
  // o que evita "clickjacking" (botões falsos por cima dos nossos).
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  // As três opções abaixo vieram do create-next-app (Next.js 16).
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Tarefa 6b: a obra abre na ficha (/obras/<id>); a edição virou uma
  // gaveta dentro dela. O endereço antigo continua funcionando (links
  // salvos, favoritos), redirecionando para a ficha. permanent: false (307)
  // para o navegador não guardar o redirecionamento para sempre.
  async redirects() {
    return [{ source: "/obras/:id/editar", destination: "/obras/:id", permanent: false }];
  },
  async headers() {
    return [{ source: "/:path*", headers: cabecalhosDeSeguranca }];
  },
};

export default nextConfig;
