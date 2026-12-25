/**
 * Prueba visible del delivery completo: abre tres ventanas (cliente, admin y repartidor),
 * hace un pedido y mueve el GPS del repartidor hasta la casa del cliente.
 *
 *   pnpm dev                              (en otra terminal)
 *   pnpm probar:delivery --solo-cliente   solo ubicación y checkout; no crea el pedido
 *   pnpm probar:delivery --continuar      retoma el último pedido si la prueba se detuvo a medias
 *   pnpm probar:delivery                  flujo completo; CREA UN PEDIDO REAL en la base de .env.local
 *
 * La primera vez inicia sesión a mano en las ventanas de admin y repartidor; luego se recuerda.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const CONTINUAR = process.argv.includes("--continuar");
const SOLO_CLIENTE = process.argv.includes("--solo-cliente");
const PLAZA_DE_ARMAS = { latitude: -13.5167, longitude: -71.9788 };
const STEPS = 6;
// La app envía la posición como máximo cada 10 s: un cambio más rápido se ignora.
const STEP_MS = 12_000;
const LOGIN_MS = 5 * 60_000;

const browser = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
].find(existsSync);
assert(browser, "Instala Chrome o Brave para correr esta prueba.");

const log = (text) => console.warn(`• ${text}`);
const contexts = [];

async function openWindow(name, column) {
  const context = await chromium.launchPersistentContext(
    `node_modules/.cache/probar-delivery/${name}`,
    {
      executablePath: browser,
      headless: process.argv.includes("--headless"),
      // Tamaño de celular fijo: así el resultado no depende de la pantalla.
      viewport: { width: 412, height: 700 },
      geolocation: PLAZA_DE_ARMAS,
      permissions: ["geolocation"],
      locale: "es-PE",
      args: [`--window-position=${column * 430},0`, "--window-size=430,800"],
    },
  );
  contexts.push(context);
  return { context, page: context.pages()[0] ?? (await context.newPage()) };
}

/** Toca un botón llevándolo antes al centro, lejos de las barras fijas de arriba y abajo. */
async function tap(locator) {
  await locator.waitFor();
  await locator.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await locator.click();
}

/** Elemento de la tarjeta de un pedido: el bloque más pequeño que tiene su número y ese elemento. */
function inOrder(page, number, target) {
  return (
    page
      .locator("div")
      .filter({ has: page.getByText(`ORDEN #${number}`, { exact: true }) })
      // Nunca un bloque que incluya otro pedido: podría tocar el botón ajeno.
      .filter({ hasNot: page.getByText(new RegExp(`^ORDEN #(?!${number}$)\\d+$`)) })
      .filter({ has: target })
      .last()
      .locator(target)
  );
}

const orderButton = (page, number, name) =>
  inOrder(page, number, page.getByRole("button", { name }));

async function login({ page }, path, who) {
  await page.goto(BASE + path);
  if (new URL(page.url()).pathname === "/login") log(`Inicia sesión como ${who} en su ventana.`);
  await page.waitForURL((url) => url.pathname.startsWith(path), { timeout: LOGIN_MS });
}

const savedLocation = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("corrales-location")).state);

async function addProduct(page) {
  await page.goto(`${BASE}/menu`);
  const buttons = page.getByRole("button", { name: /^Agregar .* al carrito$/ });
  await buttons.first().waitFor();
  for (let i = 0; i < (await buttons.count()); i++) {
    if (!(await buttons.nth(i).isEnabled())) continue;
    await tap(buttons.nth(i));
    await page.waitForTimeout(1_000);
    const items = await page.evaluate(
      () => JSON.parse(localStorage.getItem("corrales-cart") ?? "{}").state?.items?.length ?? 0,
    );
    if (items > 0) return;
    // Los productos con opciones abren su detalle: probamos con el siguiente.
    await page.goto(`${BASE}/menu`);
    await buttons.first().waitFor();
  }
  throw new Error("No hay ningún producto sin opciones y con stock en la carta.");
}

async function clientCheckout({ page }) {
  await page.goto(BASE);
  // Cada prueba empieza como un cliente nuevo que ya aceptó las cookies.
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem("corrales-cookies-accepted", "true");
  });
  await page.reload();

  log("Cliente: elige su ubicación una sola vez.");
  await tap(page.getByRole("button", { name: "Elegir ubicación" }));
  await page.locator(".mapboxgl-ctrl-geocoder--input").fill("");
  await page.locator(".mapboxgl-ctrl-geocoder--input").pressSequentially("jiron anta cusco", {
    delay: 60,
  });
  await tap(page.locator(".suggestions li").filter({ hasText: "Anta" }).first());
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("corrales-location")).state.lat !== null,
  );
  const chosen = await savedLocation(page);
  assert.match(chosen.address, /Anta/);

  log("Cliente: agrega un producto y va al checkout.");
  await addProduct(page);
  await page.goto(`${BASE}/checkout`);
  await page.getByPlaceholder("Ej. Juan Pérez").fill("Prueba Automática");
  await page.getByPlaceholder("999 999 999").fill("999999999");
  await tap(page.getByRole("button", { name: "Continuar" }));
  await page.getByText("Ya tenemos tu ubicación").waitFor();
  assert.equal(
    (await savedLocation(page)).address,
    chosen.address,
    "El checkout perdió la dirección.",
  );

  log("Cliente: arrastra el pin y la dirección cambia.");
  const pin = page.locator(".mapboxgl-marker");
  // Al centro: arrastramos con el ratón y la barra inferior no debe tapar el pin.
  await pin.evaluate((el) =>
    el.parentElement.scrollIntoView({ block: "center", behavior: "instant" }),
  );
  await page.waitForTimeout(2_000);
  const box = await pin.boundingBox();
  assert(box, "No se ve el pin en el mapa.");
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y + 70, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(3_000);
  const moved = await savedLocation(page);
  assert.notDeepEqual([moved.lat, moved.lng], [chosen.lat, chosen.lng], "El pin no se movió.");
  log(`   antes: ${chosen.address}`);
  log(`   ahora: ${moved.address}`);
  assert.notEqual(moved.address, chosen.address, "La dirección no siguió al pin.");

  await tap(page.getByRole("button", { name: "Continuar" }));
  await page.getByRole("button", { name: "Pagar al recibir" }).waitFor();
  return moved;
}

async function getOrder({ page }, id) {
  const { order } = await (await page.request.get(`${BASE}/api/pedido?id=${id}`)).json();
  assert(order, "No se encontró el pedido.");
  return order;
}

async function buy({ page }) {
  await tap(page.getByRole("button", { name: "Pagar al recibir" }));
  await tap(page.getByRole("link", { name: "Ver estado de mi pedido" }));
  await page.waitForURL(/\/pedido\//);
}

async function openLastOrder({ page }) {
  await page.goto(BASE);
  const id = await page.evaluate(
    () => JSON.parse(localStorage.getItem("corrales-last-order") ?? "{}").state?.orderId,
  );
  assert(id, "No hay un pedido anterior para continuar.");
  await page.goto(`${BASE}/pedido/${id}`);
  return savedLocation(page);
}

async function deliver(client, admin, rider, home) {
  const id = new URL(client.page.url()).pathname.split("/").pop();
  const { order_number: number, deliveryCode: code, status } = await getOrder(client, id);
  log(`Cliente: pedido #${number}, código ${code}, estado «${status}».`);
  assert(!["entregado", "cancelado"].includes(status), "Ese pedido ya está cerrado.");

  if (status === "pendiente" || status === "preparando") {
    log("Admin: acepta y marca listo.");
    await admin.page.goto(`${BASE}/admin/delivery`);
    if (status === "pendiente") {
      await tap(orderButton(admin.page, number, /Aceptar y Preparar/));
    }
    await tap(orderButton(admin.page, number, /^Listo/));
  }

  log("Repartidor: toma el pedido y sale.");
  await rider.page.goto(`${BASE}/delivery`);
  if (status !== "en_camino") await tap(orderButton(rider.page, number, /Tomar pedido/));
  await client.page.getByText("Tu pedido va en camino.").waitFor();

  for (let step = 0; step <= STEPS; step++) {
    const part = step / STEPS;
    await rider.context.setGeolocation({
      latitude: PLAZA_DE_ARMAS.latitude + (home.lat - PLAZA_DE_ARMAS.latitude) * part,
      longitude: PLAZA_DE_ARMAS.longitude + (home.lng - PLAZA_DE_ARMAS.longitude) * part,
    });
    log(`Repartidor: ${Math.round(part * 100)} % del camino.`);
    await rider.page.waitForTimeout(STEP_MS);
    const map = client.page.locator(".mapboxgl-map");
    if (await map.count()) {
      await map.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    }
    await client.page.screenshot({ path: `node_modules/.cache/probar-delivery/paso-${step}.png` });
  }

  const order = await getOrder(client, id);
  assert(order.driver, "El cliente no recibió la ubicación del repartidor.");
  assert(
    Math.hypot(order.driver.lat - home.lat, order.driver.lng - home.lng) < 0.0005,
    "La última posición que ve el cliente no es la casa.",
  );
  await client.page.locator(".mapboxgl-marker").first().waitFor();

  log("Repartidor: entrega con el código.");
  await inOrder(rider.page, number, rider.page.getByPlaceholder("0000")).fill(code);
  await tap(orderButton(rider.page, number, /Entregado/));
  await client.page.getByText("Pedido entregado. ¡Buen provecho!").waitFor();
  await admin.page.goto(`${BASE}/admin/delivery/${id}`);
}

try {
  const client = await openWindow("cliente", 0);
  if (SOLO_CLIENTE) {
    await clientCheckout(client);
  } else {
    const admin = await openWindow("admin", 1);
    const rider = await openWindow("repartidor", 2);
    await Promise.all([
      login(admin, "/admin", "administrador"),
      login(rider, "/delivery", "repartidor"),
    ]);
    let home;
    if (CONTINUAR) {
      home = await openLastOrder(client);
    } else {
      home = await clientCheckout(client);
      await buy(client);
    }
    await deliver(client, admin, rider, home);
  }
  log("✅ Todo funcionó.");
  if (!SOLO_CLIENTE) {
    log("Las ventanas quedan abiertas para que revises. Pulsa Ctrl+C para cerrar.");
    await new Promise(() => setInterval(() => {}, 60_000));
  }
} catch (error) {
  const at = error.stack?.match(/probar-delivery\.mjs:\d+/g)?.join(" ← ");
  console.error(`❌ ${error.message.split("\n").slice(0, 3).join("\n")}\n   en ${at}`);
  process.exitCode = 1;
  await contexts[0]
    ?.pages()[0]
    ?.screenshot({ path: "node_modules/.cache/probar-delivery/error.png" })
    .catch(() => {});
} finally {
  await Promise.all(contexts.map((context) => context.close()));
}
