"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { useGeolocation } from "@/hooks/useGeolocation";
import { refreshDeliveryFee, useDeliveryFee } from "@/lib/delivery-fee";
import type { LatLng } from "@/lib/maps";
import { coordsLabel, moveLocation } from "@/lib/move-location";
import { refreshStoreStatus, useStoreStatus } from "@/lib/store-status";
import { isWalletBeta } from "@/lib/wallet";
import { useCartStore } from "@/store/cart";
import { useLastOrder } from "@/store/last-order";
import { useLocationStore } from "@/store/location";

import { type CheckoutFormData, checkoutSchema } from "./checkoutSchema";
import { CARD_PAYMENT_ENABLED, openCulqiModal } from "./culqiCheckout";
import { LocationPicker } from "./LocationPicker";
import { MapboxAutocomplete } from "./MapboxAutocomplete";
import { OrderConfirmation } from "./OrderConfirmation";
import { OrderSummary } from "./OrderSummary";
import { UpsellSection } from "./UpsellSection";

type CheckoutStep = 1 | 2 | 3;

const CHECKOUT_STEPS: Array<{ number: CheckoutStep; label: string }> = [
  { number: 1, label: "Cliente" },
  { number: 2, label: "Entrega" },
  { number: 3, label: "Pago" },
];

export function CheckoutForm() {
  const { items, total, clearCart, deliveryCost } = useCartStore();
  useDeliveryFee(true);
  const router = useRouter();
  const [walletBeta] = useState(isWalletBeta);
  const closedReason = useStoreStatus((s) => s.closedReason);
  const [activeStep, setActiveStep] = useState<CheckoutStep>(1);
  const [highestStepReached, setHighestStepReached] = useState<CheckoutStep>(1);

  const { requestLocation } = useGeolocation();
  // La misma ubicación que se elige en el inicio o en el encabezado.
  const saved = useLocationStore();
  const [locLoading, setLocLoading] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    orderNumber: number;
    paid: boolean;
    pickup: boolean;
    orderId: string;
  } | null>(null);
  const saveLastOrder = useLastOrder((s) => s.save);
  const [needsHouseNumber, setNeedsHouseNumber] = useState(false);
  const [baseAddress, setBaseAddress] = useState("");

  // El mismo punto que se guarda con el pedido.
  const point =
    saved.lat !== null && saved.lng !== null ? { lat: saved.lat, lng: saved.lng } : null;

  async function moveTo(next: LatLng, fallback?: string) {
    const street = await moveLocation(next, fallback);
    if (street) {
      setBaseAddress(street);
      setNeedsHouseNumber(!/\d/.test(street));
    }
    return street;
  }

  async function handleLocation() {
    if (!navigator.geolocation) {
      toast.error("Tu dispositivo no soporta geolocalización.");
      return;
    }
    setLocLoading(true);
    const loc = await requestLocation();
    setLocLoading(false);
    if (loc) {
      if (await moveTo(loc, coordsLabel(loc))) {
        toast.success("Dirección obtenida desde tu ubicación.");
      } else {
        toast.success("Ubicación capturada correctamente.");
      }
    } else {
      toast.error("No se pudo obtener la ubicación. Verifica los permisos.");
    }
  }

  const {
    control,
    register,
    handleSubmit,
    trigger,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormData>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      deliveryType: saved.deliveryType,
      address: saved.address,
      receiptType: "nota",
    },
  });

  // El encabezado también puede cambiar la ubicación con el checkout abierto.
  useEffect(() => {
    setValue("address", saved.address, { shouldValidate: saved.address !== "" });
  }, [saved.address, setValue]);
  useEffect(() => {
    setValue("deliveryType", saved.deliveryType);
  }, [saved.deliveryType, setValue]);

  const deliveryType = useWatch({ control, name: "deliveryType" });
  const addressValue = useWatch({ control, name: "address" });
  const receiptType = useWatch({ control, name: "receiptType" });

  function orderItems() {
    return items.map((item) => ({
      product_id: item.product.id,
      variant_id: item.variant.id,
      quantity: item.quantity,
      selected_options: Object.values(item.selectedOptions).flatMap((options) =>
        options.map((option) => ({ option_id: option.optionId, quantity: option.quantity })),
      ),
    }));
  }

  async function onSubmit(data: CheckoutFormData) {
    const closed = await refreshStoreStatus();
    if (closed) {
      toast.error(closed);
      return;
    }
    const amountInCents = Math.round(total() * 100);

    const locationUrl = point
      ? `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}`
      : undefined;

    openCulqiModal(
      amountInCents,
      async (tokenId, email) => {
        setIsPaying(true);
        try {
          const res = await fetch("/api/payment/charge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              token: tokenId,
              email,
              deliveryType: data.deliveryType,
              customerName: data.name,
              customerPhone: data.phone,
              customerAddress: data.address,
              customerNotes: data.notes,
              customerLocationUrl: locationUrl,
              receiptType: data.receiptType,
              docNumber: data.docNumber,
              businessName: data.businessName,
              items: orderItems(),
            }),
          });

          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error ?? "Pago rechazado.");
          }

          const { orderNumber, orderId } = (await res.json()) as {
            orderNumber: number;
            orderId: string;
          };
          saveLastOrder(orderId);

          clearCart();
          setConfirmed({
            orderNumber,
            orderId,
            paid: true,
            pickup: data.deliveryType === "pickup",
          });
          window.scrollTo({ top: 0 });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "No pudimos procesar el pago.");
        } finally {
          setIsPaying(false);
        }
      },
      (errMsg) => toast.error(errMsg),
    );
  }

  /** Pedido sin cobro en línea: se paga al recibirlo o por billetera en la página del pedido. */
  async function placeOrder(data: CheckoutFormData, paymentMethod: "cash" | "yape") {
    const closed = await refreshStoreStatus();
    if (closed) {
      toast.error(closed);
      return;
    }
    const locationUrl = point
      ? `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lng}`
      : undefined;
    setIsPaying(true);
    try {
      const res = await fetch("/api/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryType: data.deliveryType,
          customerName: data.name,
          customerPhone: data.phone,
          customerAddress: data.address,
          customerNotes: data.notes,
          customerLocationUrl: locationUrl,
          receiptType: data.receiptType,
          docNumber: data.docNumber,
          businessName: data.businessName,
          paymentMethod,
          items: orderItems(),
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "No pudimos crear el pedido.");
      const { orderNumber, orderId } = result as { orderNumber: number; orderId: string };
      saveLastOrder(orderId);
      clearCart();
      if (paymentMethod === "yape") {
        router.push(`/pedido/${orderId}`);
        return;
      }
      setConfirmed({ orderNumber, orderId, paid: false, pickup: data.deliveryType === "pickup" });
      window.scrollTo({ top: 0 });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No pudimos crear el pedido.");
    } finally {
      setIsPaying(false);
    }
  }

  const isLoading = isSubmitting || isPaying;
  // Nadie paga sin ver antes el precio del delivery.
  const cannotPay = isLoading || items.length === 0 || deliveryCost === null || closedReason !== null;

  async function goToNextStep() {
    if (activeStep === 3) return;

    const fieldsByStep: Record<1 | 2, Array<keyof CheckoutFormData>> = {
      1: ["name", "phone"],
      2: ["deliveryType", "address"],
    };
    const isValid = await trigger(fieldsByStep[activeStep]);
    if (!isValid) return;
    if (activeStep === 2) {
      const problem = await refreshDeliveryFee();
      if (problem) {
        toast.error(problem);
        return;
      }
    }

    const nextStep = (activeStep + 1) as CheckoutStep;
    setActiveStep(nextStep);
    setHighestStepReached((current) => Math.max(current, nextStep) as CheckoutStep);
    window.scrollTo({ top: 0 });
  }

  function goToStep(step: CheckoutStep) {
    if (step > highestStepReached) return;
    setActiveStep(step);
    window.scrollTo({ top: 0 });
  }

  if (confirmed) {
    return (
      <OrderConfirmation
        title={`${confirmed.paid ? "¡Pago confirmado! " : ""}Pedido #${confirmed.orderNumber} recibido`}
        message={
          (confirmed.pickup
            ? "Ya lo estamos preparando. Te avisaremos cuando esté listo para recoger."
            : "Ya lo estamos preparando y te lo llevaremos a tu dirección. Tu código de entrega está en el estado del pedido.") +
          (confirmed.paid ? "" : " Pagas al recibirlo.")
        }
        primaryHref={`/pedido/${confirmed.orderId}`}
        primaryLabel="Ver estado de mi pedido"
        actionHref="/"
        actionLabel="Volver al inicio"
      />
    );
  }

  return (
    <>
      <Script src="https://js.culqi.com/checkout-js" strategy="lazyOnload" />

      <div className="mx-auto max-w-6xl px-4 py-8">
        {closedReason && (
          <div className="bg-error/10 border-error/30 mb-8 flex items-start gap-3 rounded-3xl border-2 p-5">
            <span
              className="material-symbols-outlined text-error mt-0.5 shrink-0"
              style={{ fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}
            >
              schedule
            </span>
            <div>
              <p className="text-error text-sm font-black tracking-wider uppercase">
                Ahora no recibimos pedidos
              </p>
              <p className="text-on-surface mt-0.5 text-sm">
                {closedReason}
              </p>
            </div>
          </div>
        )}

        <header className="mb-8">
          <h1 className="text-on-surface mb-2 text-3xl font-black tracking-tighter">
            Finalizar Pedido
          </h1>
          <p className="text-on-surface-variant leading-relaxed">
            Completa tus datos para disfrutar del mejor sabor a la brasa.
          </p>
        </header>

        <nav aria-label="Progreso del checkout" className="mb-8 flex items-center justify-center">
          {CHECKOUT_STEPS.map((step, index) => {
            const isActive = step.number === activeStep;
            const isAvailable = step.number <= highestStepReached;
            return (
              <div key={step.number} className="flex items-center">
                <button
                  type="button"
                  disabled={!isAvailable}
                  aria-current={isActive ? "step" : undefined}
                  onClick={() => goToStep(step.number)}
                  className="flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span
                    className={`flex size-9 items-center justify-center rounded-full text-sm font-black transition-colors ${
                      isActive
                        ? "bg-primary text-white"
                        : isAvailable
                          ? "bg-primary/15 text-primary"
                          : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {step.number}
                  </span>
                  <span
                    className={`hidden text-sm font-bold sm:inline ${isActive ? "text-primary" : "text-on-surface-variant"}`}
                  >
                    {step.label}
                  </span>
                </button>
                {index < CHECKOUT_STEPS.length - 1 && (
                  <span className="bg-outline-variant mx-3 h-px w-8 sm:mx-5 sm:w-14" />
                )}
              </div>
            );
          })}
        </nav>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 items-start gap-8 md:grid-cols-2"
        >
          {/* ── Left: Customer data ──────────────────────── */}
          <section className="space-y-6">
            <div className="shadow-card space-y-6 rounded-3xl bg-white p-6">
              <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight">
                <span
                  className="material-symbols-outlined text-primary"
                  style={{ fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}
                >
                  person
                </span>
                {activeStep === 1
                  ? "Datos del Cliente"
                  : activeStep === 2
                    ? "Datos de Entrega"
                    : "Pago seguro"}
              </h2>

              {activeStep === 1 && (
                <>
                  {/* Name */}
                  <div className="space-y-1.5">
                    <label className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                      Nombre Completo
                    </label>
                    <input
                      {...register("name")}
                      type="text"
                      placeholder="Ej. Juan Pérez"
                      className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full rounded-xl border-none px-4 py-4 transition-all focus:ring-2 focus:outline-none"
                    />
                    {errors.name && (
                      <p className="text-error ml-1 text-xs">{errors.name.message}</p>
                    )}
                  </div>

                  {/* Phone */}
                  <div className="space-y-1.5">
                    <label className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                      Teléfono / WhatsApp
                    </label>
                    <input
                      {...register("phone")}
                      type="tel"
                      placeholder="999 999 999"
                      className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full rounded-xl border-none px-4 py-4 transition-all focus:ring-2 focus:outline-none"
                    />
                    {errors.phone && (
                      <p className="text-error ml-1 text-xs">{errors.phone.message}</p>
                    )}
                  </div>
                  <p className="text-on-surface-variant text-sm leading-relaxed">
                    Usaremos estos datos para confirmar tu pedido y comunicarnos contigo.
                  </p>
                </>
              )}

              {activeStep === 2 && (
                <div className="space-y-6">
                  {/* Delivery type toggle */}
                  <div className="space-y-3">
                    <label className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                      Tipo de Entrega
                    </label>
                    <div className="bg-surface-container-highest flex rounded-2xl p-1">
                      {["delivery", "pickup"].map((type) => (
                        <label key={type} className="flex-1 cursor-pointer">
                          <input
                            {...register("deliveryType", {
                              onChange: (e) => saved.setDeliveryType(e.target.value),
                            })}
                            type="radio"
                            value={type}
                            className="sr-only"
                          />
                          <span
                            className={`block rounded-xl px-4 py-3 text-center text-sm font-bold transition-all ${
                              deliveryType === type
                                ? "bg-primary text-on-primary shadow-primary/20 shadow-lg"
                                : "text-on-surface-variant hover:bg-surface-container-high"
                            }`}
                          >
                            {type === "delivery" ? "Delivery" : "Recojo en tienda"}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {/* Address (conditional) */}
                  {deliveryType === "delivery" && (
                    <div className="space-y-1.5">
                      <label className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                        Dirección de entrega
                      </label>
                      <MapboxAutocomplete
                        value={addressValue}
                        onChange={(val) => saved.setAddress(val)}
                        onCoordinates={(lat, lng) =>
                          saved.setAddress(useLocationStore.getState().address, lat, lng)
                        }
                      />
                      {needsHouseNumber && saved.address.startsWith(baseAddress) && (
                        <div className="flex items-center gap-2 pt-1">
                          <span className="text-on-surface-variant shrink-0 text-[11px] font-bold tracking-widest uppercase">
                            Nro de casa
                          </span>
                          <input
                            key={baseAddress}
                            type="text"
                            inputMode="numeric"
                            placeholder="123"
                            onChange={(e) => {
                              const nro = e.target.value;
                              saved.setAddress(
                                nro ? `${baseAddress} ${nro}` : baseAddress,
                                point?.lat,
                                point?.lng,
                              );
                            }}
                            className="bg-surface-container-high text-on-surface focus:ring-primary/20 w-16 rounded-lg px-2 py-1.5 text-center text-sm font-bold focus:ring-2 focus:outline-none"
                          />
                          <span className="text-outline text-[11px]">
                            Sin número → déjalo vacío
                          </span>
                        </div>
                      )}
                      {errors.address && (
                        <p className="text-error ml-1 text-xs">{errors.address.message}</p>
                      )}
                    </div>
                  )}

                  {/* Ubicación (solo para delivery) */}
                  {deliveryType === "delivery" && (
                    <div className="space-y-3">
                      <div>
                        <p className="text-on-surface-variant mb-0.5 ml-1 text-xs font-bold tracking-widest uppercase">
                          Tu Ubicación
                        </p>
                        <p className="text-on-surface-variant ml-1 text-[11px] leading-relaxed">
                          {point
                            ? "Ya tenemos tu ubicación. Mueve el pin y la dirección se actualiza; también puedes usar tu ubicación actual o buscar otra."
                            : "Busca tu dirección o comparte tu ubicación para marcar tu puerta en el mapa y calcular el delivery."}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleLocation}
                        disabled={locLoading}
                        className="border-outline-variant bg-surface-container hover:border-primary hover:bg-primary/5 flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed py-4 transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <span
                          className={`material-symbols-outlined text-primary transition-all ${locLoading ? "animate-spin" : ""}`}
                          style={{
                            fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24",
                          }}
                        >
                          {locLoading ? "progress_activity" : "my_location"}
                        </span>
                        <span className="text-on-surface text-sm font-bold">
                          {locLoading ? "Obteniendo ubicación..." : "Usar mi ubicación actual"}
                        </span>
                      </button>

                      {point && (
                        <p className="text-on-surface-variant ml-1 flex items-center gap-1 text-xs">
                          <span
                            className="material-symbols-outlined text-sm"
                            style={{
                              fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24",
                            }}
                          >
                            pin_drop
                          </span>
                          Coordenadas: {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
                        </p>
                      )}
                    </div>
                  )}

                  {deliveryType === "delivery" && point && (
                    <LocationPicker point={point} onChange={(next) => void moveTo(next)} />
                  )}

                  {/* Notes */}
                  <div className="space-y-1.5">
                    <label className="text-on-surface-variant ml-1 text-xs font-bold tracking-widest uppercase">
                      Notas del pedido
                    </label>
                    <textarea
                      {...register("notes")}
                      rows={3}
                      placeholder="Ej. Sin cremas, la puerta es roja, etc."
                      className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full resize-none rounded-xl border-none px-4 py-4 transition-all focus:ring-2 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {activeStep === 3 && (
                <div className="space-y-5">
                  <fieldset className="space-y-3">
                    <legend className="text-on-surface-variant ml-1 block text-xs font-bold tracking-widest uppercase">
                      Tipo de comprobante
                    </legend>
                    <div className="bg-surface-container-highest flex rounded-2xl p-1">
                      {(
                        [
                          ["nota", "Nota de venta"],
                          ["boleta", "Boleta"],
                          ["factura", "Factura"],
                        ] as const
                      ).map(([type, label]) => (
                        <label key={type} className="flex-1 cursor-pointer">
                          <input
                            {...register("receiptType")}
                            type="radio"
                            value={type}
                            className="peer sr-only"
                          />
                          <span className="text-on-surface-variant peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-primary block rounded-xl px-2 py-3 text-center text-sm font-bold transition-all peer-focus-visible:outline-2">
                            {label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  {receiptType === "nota" ? (
                    <p className="text-on-surface-variant text-sm">
                      Saldrá a tu nombre. No necesitas documento.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="docNumber"
                        className="text-on-surface-variant ml-1 block text-xs font-bold tracking-widest uppercase"
                      >
                        {receiptType === "factura" ? "RUC" : "DNI"}
                      </label>
                      <input
                        id="docNumber"
                        {...register("docNumber")}
                        inputMode="numeric"
                        maxLength={receiptType === "factura" ? 11 : 8}
                        className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full rounded-xl border-none px-4 py-4 transition-all focus:ring-2 focus:outline-none"
                      />
                      {errors.docNumber && (
                        <p className="text-error ml-1 text-xs">{errors.docNumber.message}</p>
                      )}
                    </div>
                  )}

                  {receiptType === "factura" && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="businessName"
                        className="text-on-surface-variant ml-1 block text-xs font-bold tracking-widest uppercase"
                      >
                        Razón social
                      </label>
                      <input
                        id="businessName"
                        {...register("businessName")}
                        className="bg-surface-container-high focus:ring-primary/20 placeholder:text-outline text-on-surface w-full rounded-xl border-none px-4 py-4 transition-all focus:ring-2 focus:outline-none"
                      />
                      {errors.businessName && (
                        <p className="text-error ml-1 text-xs">{errors.businessName.message}</p>
                      )}
                    </div>
                  )}

                  <p className="text-on-surface-variant text-sm">
                    {receiptType === "nota"
                      ? "Precios con IGV incluido."
                      : `IGV (18%) incluido en el total: S/ ${(total() - total() / 1.18).toFixed(2)}`}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* ── Right: Order summary + payment ───────────── */}
          <aside className="space-y-6 md:sticky md:top-24">
            <OrderSummary />
            {activeStep < 3 && <UpsellSection />}

            <div className="shadow-card space-y-4 rounded-3xl bg-white p-6">
              {activeStep < 3 && (
                <button
                  type="button"
                  onClick={() => void goToNextStep()}
                  className="bg-primary text-on-primary shadow-primary/30 flex w-full items-center justify-center gap-3 rounded-2xl py-5 text-lg font-black tracking-tight shadow-lg transition-all hover:scale-[1.02] active:scale-95"
                >
                  Continuar
                  <span className="material-symbols-outlined text-xl" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              )}

              {activeStep === 3 && (
                <>
                  {/* Submit */}
                  {CARD_PAYMENT_ENABLED && (
                    <button
                      type="submit"
                      disabled={cannotPay}
                      className="bg-primary text-on-primary shadow-primary/30 flex w-full items-center justify-center gap-3 rounded-2xl py-5 text-lg font-black tracking-tight shadow-lg transition-all hover:scale-[1.02] active:scale-95 disabled:scale-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoading ? (
                        <>
                          <span
                            className="material-symbols-outlined animate-spin text-xl"
                            style={{
                              fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24",
                            }}
                          >
                            progress_activity
                          </span>
                          Procesando pago...
                        </>
                      ) : (
                        <>
                          <span
                            className="material-symbols-outlined text-xl"
                            style={{
                              fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24",
                            }}
                          >
                            credit_card
                          </span>
                          Pagar con Culqi
                        </>
                      )}
                    </button>
                  )}

                  {walletBeta && (
                    <button
                      type="button"
                      disabled={cannotPay}
                      onClick={handleSubmit((data) => placeOrder(data, "yape"))}
                      className="bg-primary text-on-primary flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-base font-bold tracking-tight transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Pagar con Yape, Plin o Lemon
                    </button>
                  )}

                  {/* Pago al recibir */}
                  <button
                    type="button"
                    disabled={cannotPay}
                    onClick={handleSubmit((data) => placeOrder(data, "cash"))}
                    className="border-primary text-primary hover:bg-primary/5 flex w-full items-center justify-center gap-2 rounded-2xl border-2 py-4 text-base font-bold tracking-tight transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span
                      className="material-symbols-outlined text-base"
                      style={{ fontVariationSettings: "'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}
                    >
                      payments
                    </span>
                    Pagar al recibir
                  </button>

                  {CARD_PAYMENT_ENABLED && (
                    <p className="text-outline flex items-center justify-center gap-1 text-center text-[10px] font-bold tracking-widest uppercase">
                      <span
                        className="material-symbols-outlined text-xs"
                        style={{
                          fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24",
                        }}
                      >
                        shield
                      </span>
                      Pago 100% Seguro · Powered by Culqi
                    </p>
                  )}
                </>
              )}
            </div>
          </aside>
        </form>
      </div>
    </>
  );
}
