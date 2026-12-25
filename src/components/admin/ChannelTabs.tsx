"use client";

import { CHANNELS, type SalesChannel } from "@/lib/orders/channel";

interface Props {
  value: SalesChannel;
  onChange: (channel: SalesChannel) => void;
  counts: Record<SalesChannel, number>;
  /** Texto extra bajo el contador (p. ej. ingresos del período). */
  extra?: Partial<Record<SalesChannel, string>>;
  /** Canales a mostrar; por defecto todos. */
  only?: SalesChannel[];
}

/** Pestañas grandes e independientes por canal de venta. */
export function ChannelTabs({ value, onChange, counts, extra, only }: Props) {
  const channels = only ? CHANNELS.filter((c) => only.includes(c.value)) : CHANNELS;

  return (
    <div role="tablist" aria-label="Canal de venta" className={`grid gap-2 md:gap-4 ${channels.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {channels.map((channel) => {
        const active = channel.value === value;
        return (
          <button
            key={channel.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(channel.value)}
            className={`relative flex flex-col items-start gap-2 rounded-3xl p-3 text-left transition-all active:scale-[0.98] lg:flex-row lg:items-center lg:gap-3 lg:p-5 ${
              active
                ? "bg-primary text-on-primary shadow-primary/30 shadow-lg"
                : "bg-surface-container-lowest text-on-surface shadow-sm hover:bg-surface-container-high"
            }`}
          >
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl lg:h-12 lg:w-12 ${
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
              <span className="block text-sm leading-tight font-black tracking-tight md:text-xl">
                {channel.label}
              </span>
              <span
                className={`hidden text-xs leading-snug md:block ${active ? "text-on-primary/80" : "text-on-surface-variant"}`}
              >
                {extra?.[channel.value] ?? channel.hint}
              </span>
            </span>
            <span
              className={`absolute top-3 right-2 rounded-2xl px-2 py-1 text-sm font-black tabular-nums lg:static lg:shrink-0 lg:px-3 lg:text-lg ${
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
