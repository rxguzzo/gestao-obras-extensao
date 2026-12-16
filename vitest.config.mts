import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Todos os testes rodam no fuso de São Paulo (UTC−3), não no fuso da máquina.
// Assim os testes de data pegam o bug do "dia anterior" (que só aparece em
// fusos atrás de UTC) em qualquer computador ou servidor de CI.
// Definido aqui, e não no script do package.json, porque "TZ=... vitest"
// não funciona no terminal do Windows.
process.env.TZ = "America/Sao_Paulo";

export default defineConfig({
  // O atalho "@/" do tsconfig, para os testes que renderizam componentes
  // (ex.: app/(sistema)/agenda/partes.test.tsx) importarem como o app.
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    env: { TZ: "America/Sao_Paulo" },
  },
});
