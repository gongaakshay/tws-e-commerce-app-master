import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { CartItem } from "./features/cart/cartSlice";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const rgx = (value: string) => `(?<=^|,)${value}(?=,|$)`;

export const totalPrice = (cartItems: CartItem[]) => {
  const total = cartItems.reduce((sum, item) => {
    const price = Number(item.price);
    const quantity = Number(item.amount || 1);
    if (!Number.isFinite(price) || !Number.isFinite(quantity)) {
      return sum;
    }
    return sum + price * quantity;
  }, 0);
  return Number(total.toFixed(2));
};

export const discountPercent = (
  price: number | string,
  oldPrice: number | string
) => {
  const regularPrice = Number(oldPrice);
  const currentPrice = Number(price);
  if (
    !Number.isFinite(regularPrice) ||
    !Number.isFinite(currentPrice) ||
    regularPrice <= 0 ||
    currentPrice > regularPrice
  ) {
    return "0%";
  }
  const discount = ((regularPrice - currentPrice) / regularPrice) * 100;
  return `${Math.max(0, Math.round(discount))}%`;
};
