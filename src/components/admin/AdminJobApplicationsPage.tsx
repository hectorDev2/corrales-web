"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { type JobApplication, getJobApplications, getResumeUrl, whatsappApplicantHref } from "@/lib/api/job-applications";

import { PAGE_CONTAINER, PageHeader } from "./PageHeader";

async function openResume(path: string) {
  // La pestaña se abre antes del await para que el navegador no la bloquee.
  const tab = window.open("", "_blank");
  if (!tab) {
    toast.error("Permite las ventanas emergentes para ver el CV.");
    return;
  }
  tab.opener = null;
  try {
    tab.location.href = await getResumeUrl(path);
  } catch {
    tab.close();
    toast.error("No se pudo abrir el CV.");
  }
}

export function AdminJobApplicationsPage() {
  const [applications, setApplications] = useState<JobApplication[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getJobApplications().then(setApplications, () => setFailed(true));
  }, []);

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader
        eyebrow="Operación"
        title="Postulaciones"
        help="CV recibidos desde «Trabaja con nosotros». Puedes abrir el PDF y escribir por WhatsApp."
        stat={{ label: "Total", value: applications?.length ?? "–" }}
      />

      {failed ? (
        <p role="alert" className="text-error py-16 text-center text-sm font-bold">
          No se pudieron cargar las postulaciones. Recarga la página.
        </p>
      ) : !applications ? (
        <p role="status" className="text-on-surface-variant py-16 text-center text-sm font-bold">Cargando…</p>
      ) : applications.length === 0 ? (
        <p className="text-on-surface-variant py-16 text-center text-sm font-bold">Sin postulaciones</p>
      ) : (
        <ul className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {applications.map((a) => (
            <li key={a.id} className="bg-surface-container-lowest space-y-3 rounded-3xl p-4 shadow-[0_4px_20px_rgba(89,65,61,0.07)]">
              <div className="min-w-0 text-sm break-words">
                <p className="text-on-surface font-black">{a.full_name}</p>
                <a href={`mailto:${a.email}`} className="text-secondary font-bold hover:underline">{a.email}</a>
                <p className="text-on-surface-variant">{a.phone ?? "Sin teléfono"}</p>
                <p className="text-on-surface-variant text-xs">
                  {new Date(a.created_at).toLocaleDateString("es-PE", { dateStyle: "long", timeZone: "America/Lima" })}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openResume(a.cv_storage_path)}
                  className="bg-surface-container-high text-on-surface flex-1 rounded-xl py-2.5 text-xs font-bold uppercase"
                >
                  Ver CV
                </button>
                {a.phone && (
                  <a
                    href={whatsappApplicantHref(a.phone, a.full_name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-primary text-on-primary flex-1 rounded-xl py-2.5 text-center text-xs font-bold uppercase"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
