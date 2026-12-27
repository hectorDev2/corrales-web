"use client";

import { useState } from "react";

import { useStoreStatus, useWatchStoreStatus } from "@/lib/store-status";
import { useTableSession } from "@/store/table-session";

export function AnnouncementBar() {
  useWatchStoreStatus();
  const closedReason = useStoreStatus((s) => s.closedReason);
  const atTable = useTableSession((s) => s.table !== null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  // Cerrar el aviso vale para ese motivo; si cambia, se vuelve a mostrar.
  if (!closedReason || atTable || dismissed === closedReason) return null;

  return (
    <div className="bg-[#111] text-white text-center text-xs md:text-sm py-2.5 px-4 flex items-center justify-center gap-2">
      <span role="status">{closedReason}</span>
      <button
        onClick={() => setDismissed(closedReason)}
        className="ml-2 shrink-0 text-white/70 hover:text-white"
        aria-label="Cerrar anuncio"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="1em"
          height="1em"
          fill="currentColor"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="m12 4.7-.7-.7L8 7.3 4.7 4l-.7.7L7.3 8 4 11.3l.7.7L8 8.7l3.3 3.3.7-.7L8.7 8z" />
        </svg>
      </button>
    </div>
  );
}
