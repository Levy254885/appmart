"use client";
import { useEffect } from "react";
import { useCart } from "@/contexts/CartContext";

export function ClearCart() {
  const { clear } = useCart();
  useEffect(() => clear(), [clear]);
  return null;
}
