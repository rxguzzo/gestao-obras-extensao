import type { MetadataRoute } from "next";

// PWA (antecipado da versão 2, aprovado em 15/12/2026): só o manifest e os
// ícones, para o celular "instalar" o sistema com ícone próprio e sem a barra
// do navegador. SEM service worker: nada de modo offline e nenhuma página ou
// dado de cliente guardado no aparelho.
// O Next serve este arquivo em /manifest.webmanifest, que o proxy deixa
// passar sem login (caminho exato; ver proxy.ts).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestão de Obras",
    short_name: "Gestão de Obras",
    description: "Gestão de obras para uma pequena empresa",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // ink do DESIGN.md (o menu lateral e o cabeçalho do celular).
    theme_color: "#262626",
    background_color: "#262626",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
