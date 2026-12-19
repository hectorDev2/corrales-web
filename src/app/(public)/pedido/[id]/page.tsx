import { OrderTracking } from "@/components/orders/OrderTracking";

export const metadata = { title: "Mi pedido", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderTracking orderId={id} />;
}
