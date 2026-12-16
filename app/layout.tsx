import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";

// next/font baixa a fonte no build e serve do nosso próprio domínio:
// sem pedido ao Google no navegador e sem "pulo" de layout ao carregar.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gestão de Obras",
  description: "Gestão de obras para uma pequena empresa",
  // PWA no iPhone: o Safari não usa os ícones do manifest, e sim o
  // apple-touch-icon; "capable" abre o app instalado sem a barra do Safari.
  // Barra de status "black": preta, com o conteúdo começando abaixo dela.
  appleWebApp: { capable: true, title: "Gestão de Obras", statusBarStyle: "black" },
  icons: { apple: "/icones/apple-touch-icon.png" },
};

// viewport-fit=cover: sem ele o env(safe-area-inset-bottom) vale sempre 0 e a
// barra de abas do celular ficaria embaixo da barra de gestos do iPhone.
export const viewport: Viewport = {
  themeColor: "#262626",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script do layout (sistema) pode pôr
    // data-menu="recolhido" no <html> antes do React assumir a página.
    <html lang="pt-BR" className={`${manrope.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
