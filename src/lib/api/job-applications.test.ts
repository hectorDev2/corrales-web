import { describe, expect, it } from "vitest";

import { whatsappApplicantHref } from "./job-applications";

describe("whatsappApplicantHref", () => {
  it("antepone 51 solo cuando falta el código de país", () => {
    expect(whatsappApplicantHref("987 654 321", "Ana")).toMatch(/^https:\/\/wa\.me\/51987654321\?text=Hola%20Ana/);
    expect(whatsappApplicantHref("+51 987-654-321", "Ana")).toContain("wa.me/51987654321?");
  });
});
