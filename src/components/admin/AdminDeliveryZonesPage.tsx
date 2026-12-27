"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  deleteDeliveryZone,
  type DeliveryZone,
  getDeliveryZones,
  saveDeliveryZone,
  type ZoneDraft,
} from "@/lib/api/delivery-zones";

import { DeliveryZonesMap, zoneColor } from "./DeliveryZonesMap";
import { PAGE_CONTAINER, PageHeader } from "./PageHeader";

const INPUT =
  "bg-surface-container-high text-on-surface focus:ring-primary/20 w-full rounded-xl px-4 py-3 focus:ring-2 focus:outline-none";

export function AdminDeliveryZonesPage() {
  // null = cargando.
  const [zones, setZones] = useState<DeliveryZone[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<ZoneDraft | null>(null);
  const [fee, setFee] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    getDeliveryZones().then(setZones, () => setFailed(true));
  }, []);

  function edit(zone: ZoneDraft) {
    setDraft(zone);
    setFee(zone.id ? zone.fee.toFixed(2) : "");
  }

  async function run(action: () => Promise<void>, ok: string) {
    setSaving(true);
    try {
      await action();
      setDraft(null);
      toast.success(ok);
      setZones(await getDeliveryZones());
    } catch {
      toast.error("No se pudo completar la acción.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(zone: DeliveryZone) {
    const last = zones?.length === 1;
    const ok = await confirm({
      title: `¿Eliminar «${zone.name}»?`,
      message: last
        ? "Es la única zona: se volverá a cobrar S/ 5.00 en cualquier ubicación."
        : "Los clientes que solo estén en esta zona ya no podrán pedir delivery.",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (ok) await run(() => deleteDeliveryZone(zone.id), "Zona eliminada.");
  }

  return (
    <div className={PAGE_CONTAINER}>
      {confirmDialog}
      <PageHeader
        eyebrow="Delivery"
        title="Zonas y precios"
        help="Dibuja en el mapa hasta dónde llegas y cuánto cobras en cada zona. Fuera de las zonas no se acepta delivery. Si dos zonas se cruzan, se cobra la más barata."
      />

      {failed ? (
        <p className="text-error text-sm font-bold">
          No se pudieron cargar las zonas. Recarga la página.
        </p>
      ) : !zones ? (
        <p className="text-on-surface-variant text-sm">Cargando zonas…</p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <DeliveryZonesMap
            zones={zones}
            draft={draft}
            onAreaChange={(area) => setDraft((d) => d && { ...d, area })}
          />

          {draft ? (
            <form
              className="space-y-4 rounded-3xl bg-white p-5"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => saveDeliveryZone({ ...draft, fee: Number(fee) }), "Zona guardada.");
              }}
            >
              <h2 className="text-on-surface text-lg font-black">
                {draft.id ? "Editar zona" : "Nueva zona"}
              </h2>
              <p className="text-on-surface-variant text-sm">
                Toca el mapa para marcar el borde de la zona. Arrastra un punto para moverlo o tócalo
                para quitarlo.
              </p>
              <label className="block space-y-1.5 text-sm font-bold">
                <span>Nombre</span>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                  pattern=".*\S.*"
                  maxLength={60}
                  placeholder="Ej. Centro"
                  className={INPUT}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-bold">
                <span>Precio del delivery (S/)</span>
                <input
                  value={fee}
                  onChange={(e) => {
                    setFee(e.target.value);
                    setDraft({ ...draft, fee: Number(e.target.value) || 0 });
                  }}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={999}
                  step={0.01}
                  required
                  placeholder="0.00 = gratis"
                  className={INPUT}
                />
              </label>
              {draft.area.length < 3 && (
                <p role="status" className="text-on-surface-variant text-sm">
                  Marca al menos 3 puntos ({draft.area.length} de 3).
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  disabled={saving}
                  className="bg-surface-container-high text-on-surface min-h-12 rounded-2xl text-sm font-bold"
                >
                  Cancelar
                </button>
                <button
                  disabled={saving || draft.area.length < 3}
                  className="bg-primary text-on-primary min-h-12 rounded-2xl text-sm font-bold disabled:opacity-60"
                >
                  {saving ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => edit({ id: null, name: "", fee: 0, area: [] })}
                className="bg-primary text-on-primary min-h-12 w-full rounded-2xl text-sm font-bold"
              >
                Nueva zona
              </button>
              {zones.length === 0 && (
                <p className="rounded-2xl bg-white p-4 text-sm">
                  Todavía no hay zonas: se cobra S/ 5.00 en cualquier ubicación. Al crear la primera,
                  solo se aceptará delivery dentro de tus zonas.
                </p>
              )}
              <ul className="space-y-3">
                {zones.map((zone, i) => (
                  <li key={zone.id} className="flex items-center gap-3 rounded-2xl bg-white p-4">
                    <span
                      className="size-4 shrink-0 rounded-full"
                      style={{ background: zoneColor(i) }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-on-surface truncate font-bold">{zone.name}</p>
                      <p className="text-primary text-sm font-black">S/ {zone.fee.toFixed(2)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => edit(zone)}
                      disabled={saving}
                      aria-label={`Editar ${zone.name}`}
                      className="material-symbols-outlined text-on-surface-variant size-11"
                    >
                      edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(zone)}
                      disabled={saving}
                      aria-label={`Eliminar ${zone.name}`}
                      className="material-symbols-outlined text-error size-11"
                    >
                      delete
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
