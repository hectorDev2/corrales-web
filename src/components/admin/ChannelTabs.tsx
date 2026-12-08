"use client";

import { CHANNELS, type SalesChannel } from "@/lib/orders/channel";

interface Props {
  value: SalesChannel;
  onChange: (channel: SalesChannel) => void;
  counts: Record<SalesChannel, number>;
  /** Texto extra bajo el contador (p. ej. ingresos del período). */
  extra?: Partial<Record<SalesChannel, string>>;
}

/** Dos pestañas grandes e independientes: Ventas (local) y Delivery. */
export function ChannelTabs({ value, onChange, counts, extra }: Props) {
  return (
    <div role="tablist" aria-label="Canal de venta" className="grid grid-cols-2 gap-3 md:gap-4">
      {CHANNELS.map((channel) => {
        const active = channel.value === value;
        return (
          <button
            key={channel.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(channel.value)}
            className={`relative flex flex-col items-start gap-2 rounded-3xl p-4 text-left transition-all active:scale-[0.98] md:flex-row md:items-center md:gap-3 md:p-5 ${
              active
                ? "bg-primary text-on-primary shadow-primary/30 shadow-lg"
                : "bg-surface-container-lowest text-on-surface shadow-sm hover:bg-surface-container-high"
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl md:h-12 md:w-12 ${
                active ? "bg-white/20" : "bg-primary/10 text-primary"
              }`}
              aria-hidden="true"
            >
              <span
                className="material-symbols-outlined text-2xl leading-none"
                style={{ fontVariationSettings: "'FILL' 1, 'wght' 400, 'GRAD' 0, 'opsz' 24" }}
              >
                {channel.icon}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-tight font-black tracking-tight md:text-xl">
                {channel.label}
              </span>
              <span
                className={`block text-xs leading-snug ${active ? "text-on-primary/80" : "text-on-surface-variant"}`}
              >
                {extra?.[channel.value] ?? channel.hint}
              </span>
            </span>
            <span
              className={`absolute top-4 right-4 rounded-2xl px-3 py-1 text-lg font-black tabular-nums md:static md:shrink-0 ${
                active ? "bg-white/20" : "bg-surface-container-high"
              }`}
              aria-label={`${counts[channel.value]} pedidos`}
            >
              {counts[channel.value]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
