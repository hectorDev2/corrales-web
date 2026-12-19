import { BandejaBuilder } from "@/components/bandeja";
import { getProducts } from "@/lib/api/products";
import type { Product } from "@/types/product";

export const metadata = {
  title: "Arma tu bandeja — Pollería & Fastfood Corrales",
  description: "Elige tus piezas de pollo, papas, ensalada y bebida y arma tu propia bandeja.",
  alternates: { canonical: "/arma-tu-bandeja" },
};

export default async function Page() {
  let products: Product[] = [];
  try {
    products = await getProducts();
  } catch {
    // Sin conexión a la carta: la bandeja se ve, pero los items quedan "No disponible".
  }
  return <BandejaBuilder products={products} />;
}
