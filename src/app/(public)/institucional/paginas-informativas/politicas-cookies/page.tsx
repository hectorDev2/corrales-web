import type { Metadata } from "next";

import { InstitutionalPage } from "@/components/institutional";

export const metadata: Metadata = {
  robots: { index: false, follow: true }, // sin valor de búsqueda: no ocupa el reporte de indexación
  title: "Política de cookies — Corrales",
  description: "Conoce cómo usamos cookies en el sitio web de Corrales.",
};

export default function Page() {
  return (
    <InstitutionalPage
      title="Política de cookies"
      currentPath="/institucional/paginas-informativas/politicas-cookies"
    >
      <p>
        Usamos cookies y almacenamiento del navegador para mantener el sitio funcionando, recordar algunas
        preferencias y entender cómo se utiliza nuestra web.
      </p>
      <section className="space-y-3">
        <h2 className="text-on-surface text-xl font-black">Cookies necesarias</h2>
        <p>
          Son esenciales para funciones como la navegación, el carrito de compras y la seguridad.
          Sin ellas, algunas partes del sitio no pueden funcionar correctamente.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-on-surface text-xl font-black">Medición de visitas</h2>
        <p>
          Usamos Vercel Analytics para saber qué secciones se visitan. No instala cookies ni te
          identifica, y los datos se analizan de forma agregada.
        </p>
      </section>
      <section className="space-y-3">
        <h2 className="text-on-surface text-xl font-black">Control de cookies</h2>
        <p>
          También puedes configurar o eliminar cookies desde las opciones de tu navegador. Ten en
          cuenta que bloquear algunas cookies puede afectar el funcionamiento del sitio.
        </p>
      </section>
    </InstitutionalPage>
  );
}
