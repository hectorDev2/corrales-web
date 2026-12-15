import { TableMenu } from "@/components/mesa/TableMenu";
import { getCategories, getProducts } from "@/lib/api/products";

export const metadata = { title: "Carta de la mesa — Corrales" };

export default async function Page() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  return <TableMenu products={products} categories={categories} />;
}
