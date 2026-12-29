import type { Metadata, Viewport } from "next";
import { Client } from "./[[...slug]]/client";
import "../fonts.css";
import "../globals.css";
import { Toaster } from "@/componentes/ui/sonner";

export const metadata: Metadata = { title: "Grupo SRV", description: "Plataforma interna do Grupo SRV" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// A aplicação fica no layout raiz para os dados da sessão não se perderem ao trocar de tela.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body>
        <Client dominioDaBio={process.env.BIO_DOMINIO}>{children}</Client>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
