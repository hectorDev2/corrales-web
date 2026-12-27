"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  countRecentWebOrders,
  getStoreSettings,
  saveStoreSettings,
  type StoreSettings,
} from "@/lib/api/store-settings";

import { PAGE_CONTAINER, PageHeader } from "./PageHeader";

const INPUT =
  "bg-surface-container-high text-on-surface focus:ring-primary/20 w-full rounded-xl px-4 py-3 focus:ring-2 focus:outline-none";

export function AdminStorePage() {
  // null = cargando.
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [recent, setRecent] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getStoreSettings().then(setSettings, () => setFailed(true));
    countRecentWebOrders().then(setRecent, () => {});
  }, []);

  async function save(changes: Partial<StoreSettings>, ok: string) {
    setSaving(true);
    try {
      await saveStoreSettings(changes);
      setSettings((s) => s && { ...s, ...changes });
      toast.success(ok);
    } catch {
      toast.error("No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  function submit(form: FormData) {
    const max = String(form.get("max")).trim();
    const opens_at = String(form.get("opens"));
    const closes_at = String(form.get("closes"));
    if (opens_at >= closes_at) {
      toast.error("La hora de cierre debe ser después de la de apertura.");
      return;
    }
    void save(
      { max_orders_per_hour: max ? Number(max) : null, opens_at, closes_at },
      "Cambios guardados.",
    );
  }

  return (
    <div className={PAGE_CONTAINER}>
      <PageHeader
        eyebrow="General"
        title="Atención de pedidos"
        help="Controla cuándo y cuántos pedidos web (delivery y recojo) recibes. Los pedidos de mesa no se limitan."
        stat={recent === null ? undefined : { label: "Última hora", value: recent }}
      />

      {failed ? (
        <p className="text-error text-sm font-bold">
          No se pudo cargar la configuración. Recarga la página.
        </p>
      ) : !settings ? (
        <p className="text-on-surface-variant text-sm">Cargando…</p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <section className="space-y-4 rounded-3xl bg-white p-5">
            <h2 className="text-on-surface text-lg font-black">
              {settings.paused ? "Pedidos web en pausa" : "Pausar pedidos web"}
            </h2>
            <p className="text-on-surface-variant text-sm">
              {settings.paused
                ? "Nadie puede pedir por la web hasta que los reanudes."
                : "Úsalo cuando la cocina esté llena. Los pedidos que ya entraron siguen su curso."}
            </p>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void save(
                  { paused: !settings.paused },
                  settings.paused ? "Pedidos reanudados." : "Pedidos en pausa.",
                )
              }
              className={`min-h-12 w-full rounded-2xl text-sm font-bold disabled:opacity-60 ${
                settings.paused ? "bg-primary text-on-primary" : "bg-error-container text-error"
              }`}
            >
              {settings.paused ? "Reanudar pedidos" : "Pausar pedidos"}
            </button>
          </section>

          <form
            className="space-y-4 rounded-3xl bg-white p-5"
            onSubmit={(e) => {
              e.preventDefault();
              submit(new FormData(e.currentTarget));
            }}
          >
            <h2 className="text-on-surface text-lg font-black">Tope y horario</h2>
            <label className="block space-y-1.5 text-sm font-bold">
              <span>Máximo de pedidos web por hora</span>
              <input
                name="max"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                step={1}
                defaultValue={settings.max_orders_per_hour ?? ""}
                placeholder="Vacío = sin tope"
                className={INPUT}
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-sm font-bold">
                <span>Abre</span>
                <input name="opens" type="time" required defaultValue={settings.opens_at} className={INPUT} />
              </label>
              <label className="block space-y-1.5 text-sm font-bold">
                <span>Cierra</span>
                <input name="closes" type="time" required defaultValue={settings.closes_at} className={INPUT} />
              </label>
            </div>
            <button
              disabled={saving}
              className="bg-primary text-on-primary min-h-12 w-full rounded-2xl text-sm font-bold disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Guardar"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
