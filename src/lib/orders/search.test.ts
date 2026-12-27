import { expect, it } from "vitest";

import { matchesOrder } from "./search";

const order = {
  order_number: 21,
  customer_name: "Héctor Pérez",
  customer_phone: "999 888 777",
  customer_address: "Jirón Junín, Anta",
  assigned_profile: { full_name: "Luis Quispe" },
};

it.each(["", "  ", "#21", "hector", "PÉREZ", "999888", "999 888 777", "junin", "quispe"])("encuentra «%s»", (q) => {
  expect(matchesOrder(order, q)).toBe(true);
});

it.each(["#22", "maria", "111"])("descarta «%s»", (q) => {
  expect(matchesOrder(order, q)).toBe(false);
});

it("funciona sin dirección ni repartidor", () => {
  const bare = { ...order, customer_address: null, assigned_profile: null };
  expect(matchesOrder(bare, "null")).toBe(false);
  expect(matchesOrder(bare, "hector")).toBe(true);
});
