import type { Metadata } from "next";
import { OrderReview } from "@/components/order/OrderReview";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false },
};

export default function OrderPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <OrderReview />
    </main>
  );
}