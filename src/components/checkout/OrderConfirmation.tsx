import Link from "next/link";

interface OrderConfirmationProps {
  title: string;
  message: string;
  actionHref: string;
  actionLabel: string;
  /** Acción principal opcional, destacada sobre actionHref (p. ej. ver el estado). */
  primaryHref?: string;
  primaryLabel?: string;
}

/** Pantalla de pedido confirmado, centrada en la pantalla (web y mesa). */
export function OrderConfirmation({
  title,
  message,
  actionHref,
  actionLabel,
  primaryHref,
  primaryLabel,
}: OrderConfirmationProps) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-md flex-col items-center justify-center gap-4 px-6 py-12 text-center"
    >
      <span
        className="material-symbols-outlined text-success animate-in zoom-in text-7xl duration-300"
        style={{ fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 48" }}
        aria-hidden="true"
      >
        check_circle
      </span>
      <h1 className="text-on-surface text-2xl font-black tracking-tighter text-balance">{title}</h1>
      <p className="text-on-surface-variant text-balance">{message}</p>
      {primaryHref && primaryLabel && (
        <Link
          href={primaryHref}
          className="bg-primary text-on-primary mt-2 flex items-center gap-2 rounded-xl px-6 py-3 font-bold"
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            receipt_long
          </span>
          {primaryLabel}
        </Link>
      )}
      <Link
        href={actionHref}
        className={
          primaryHref
            ? "text-primary rounded-xl px-6 py-2 font-bold underline underline-offset-4"
            : "bg-primary text-on-primary mt-2 rounded-xl px-6 py-3 font-bold"
        }
      >
        {actionLabel}
      </Link>
    </section>
  );
}
