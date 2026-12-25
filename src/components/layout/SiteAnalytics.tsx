"use client";

import { Analytics } from "@vercel/analytics/next";

/** Los enlaces de pedido y de mesa dan acceso a datos: su identificador no se envía a la analítica. */
export function redactUrl(url: string) {
  return url.replace(/\/(pedido|mesa)\/(?!carta\b|mis-pedidos\b)[^/?#]+/, "/$1/[id]");
}

export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: redactUrl(event.url) })} />;
}
