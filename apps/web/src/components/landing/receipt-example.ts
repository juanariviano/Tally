import { allocateProportional, splitEvenly } from "@tally/core";

export const people = [
  { id: "juan", name: "Juan", order: 0, item: "Nasi ayam + es teh", price: 38_000 },
  { id: "budi", name: "Budi", order: 1, item: "Nasi campur", price: 32_000 },
  { id: "citra", name: "Citra", order: 2, item: "Nasi telur + es teh", price: 28_000 },
];
export const sharedDish = { name: "Tempe goreng (bertiga)", price: 12_000 };

export function calculateLunchReceipt(
  orders: readonly { id: string; price: number }[],
  sharedPrice: number,
  service: boolean,
  tax: boolean,
) {
  const shared = splitEvenly(sharedPrice, orders.map((order) => order.id));
  const weights = orders.map((order, index) => ({ memberId: order.id, weight: order.price + shared[index]!.amount }));
  const subtotal = weights.reduce((sum, order) => sum + order.weight, 0);
  const serviceFee = service ? Math.round(subtotal * 0.05) : 0;
  const taxFee = tax ? Math.round((subtotal + serviceFee) * 0.1) : 0;
  const total = subtotal + serviceFee + taxFee;
  return { subtotal, serviceFee, taxFee, total, shares: subtotal > 0 ? allocateProportional(total, weights) : [] };
}
