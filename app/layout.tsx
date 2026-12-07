import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ProveedorDemo } from "@/contexto/demostracion";
import { ProveedorModulosDemo } from "@/contexto/modulos-demo";
import { PersistenciaDemo } from "@/componentes/estructura/persistencia-demo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  applicationName: "AYTANA",
  title: "AYTANA | Sistema de gestión organizacional",
  description: "AYTANA reúne la organización, las personas y el seguimiento de la gestión empresarial.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><ProveedorDemo><ProveedorModulosDemo><PersistenciaDemo>{children}</PersistenciaDemo></ProveedorModulosDemo></ProveedorDemo></body>
    </html>
  );
}
