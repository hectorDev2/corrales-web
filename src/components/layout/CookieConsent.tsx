"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const COOKIE_CONSENT_KEY = "corrales-cookies-accepted";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const pathname = usePathname();
  // Los paneles internos (admin, cocina, delivery) no necesitan el aviso de cookies del sitio público.
  const internal = /^\/(admin|cocina|delivery|login)(\/|$)/.test(pathname);

  useEffect(() => {
    const accepted = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!accepted) setVisible(true);
  }, []);

  function accept() {
    localStorage.setItem(COOKIE_CONSENT_KEY, "true");
    setVisible(false);
  }

  if (!visible || internal) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 pointer-events-none md:items-center">
      <div className="pointer-events-auto w-full max-w-lg bg-white rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.15)] border border-[#e5e5e5] overflow-hidden">
        <div className="p-6 space-y-4">
          {/* Text content */}
          <div className="space-y-2">
            <span className="text-sm font-black uppercase tracking-widest text-[#111111]">
              Política de cookies
            </span>
            <p className="text-sm text-[#666666] leading-relaxed">
              Usamos cookies necesarias para que el sitio funcione y medimos las visitas de forma
              anónima, sin cookies de seguimiento. Conoce más en nuestra política de cookies{" "}
              <a
                href="/institucional/paginas-informativas/politicas-cookies"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary/80 transition-colors"
              >
                haciendo click aquí
              </a>
            </p>
          </div>

          <button
            onClick={accept}
            className="w-full h-12 rounded-xl bg-primary text-white text-sm font-bold uppercase tracking-wider hover:bg-primary/90 active:scale-95 transition-all"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
