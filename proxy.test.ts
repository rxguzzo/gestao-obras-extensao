import { describe, expect, it } from "vitest";
import { deveRedirecionarParaLogin } from "./lib/auth/rotas";
import { config } from "./proxy";

// O matcher do proxy decide quais caminhos passam por ele (e, sem login, vão
// para /login). O Next compila "/(...)" com o path-to-regexp; para um padrão
// de grupo único como o nosso, isso equivale a ^/(...)$.
const passaPeloProxy = (caminho: string) => new RegExp(`^${config.matcher[0]}$`).test(caminho);

// Sem login: o proxy só redireciona os caminhos que passam por ele E não são
// públicos (lib/auth/rotas.ts).
const vaiParaLoginSemSessao = (caminho: string) => passaPeloProxy(caminho) && deveRedirecionarParaLogin(caminho, false);

describe("proxy: PWA (manifest e ícones sem login)", () => {
  it("o manifest e os ícones respondem sem login", () => {
    for (const caminho of [
      "/manifest.webmanifest",
      "/icones/icone-192.png",
      "/icones/icone-512.png",
      "/icones/icone-maskable-512.png",
      "/icones/apple-touch-icon.png",
    ]) {
      expect(vaiParaLoginSemSessao(caminho), caminho).toBe(false);
    }
  });

  it("só o caminho exato do manifest: variações continuam protegidas", () => {
    for (const caminho of ["/manifest.webmanifest/obras", "/obras/manifest.webmanifest", "/manifest.webmanifestx", "/manifest"]) {
      expect(vaiParaLoginSemSessao(caminho), caminho).toBe(true);
    }
  });

  it("as rotas protegidas continuam indo para /login", () => {
    for (const caminho of ["/", "/obras", "/obras/123", "/financeiro", "/agenda", "/exportar/obras", "/api/obras/1/fotos"]) {
      expect(vaiParaLoginSemSessao(caminho), caminho).toBe(true);
    }
  });
});
