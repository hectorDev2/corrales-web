import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));

async function redirectFor(role: string, path: string) {
  const single = vi.fn().mockResolvedValue({ data: { role } });
  vi.mocked(createServerClient).mockReturnValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "u1" } } }) },
    from: () => ({ select: () => ({ eq: () => ({ single }) }) }),
  } as never);
  const response = await proxy(new NextRequest(`http://localhost${path}`));
  return response.headers.get("location");
}

describe("proxy", () => {
  it("deja al admin entrar a cocina, pero no a caja ni al repartidor", async () => {
    expect(await redirectFor("admin", "/cocina")).toBeNull();
    expect(await redirectFor("admin", "/caja")).toBe("http://localhost/admin");
    expect(await redirectFor("admin", "/delivery")).toBe("http://localhost/admin");
  });

  it("mantiene a los demás perfiles fuera de cocina", async () => {
    expect(await redirectFor("delivery", "/cocina")).toBe("http://localhost/delivery");
    expect(await redirectFor("cocina", "/admin")).toBe("http://localhost/cocina");
  });
});
