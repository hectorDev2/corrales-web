import Link from "next/link";

export const metadata = { title: "Página no encontrada — Corrales" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-primary text-7xl font-black">404</p>
      <h1 className="text-on-surface text-2xl font-black">Esta página no está en la carta</h1>
      <p className="text-on-surface-variant max-w-sm text-sm">
        El enlace puede estar mal escrito o la página ya no existe.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link href="/menu" className="bg-primary rounded-xl px-6 py-3 text-sm font-bold text-white uppercase">
          Ver la carta
        </Link>
        <Link href="/" className="text-on-surface rounded-xl border-2 border-gray-200 px-6 py-3 text-sm font-bold uppercase">
          Ir al inicio
        </Link>
      </div>
    </main>
  );
}
