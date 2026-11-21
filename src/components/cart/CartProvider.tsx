"use client";

import {
  createContext,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  EMPTY_CART,
  addToCart,
  cartTotals,
  clearCart,
  getCartSnapshot,
  setLineQuantity,
  setOrderNote,
  subscribeCart,
  type AddInput,
} from "@/lib/cart/store";

type SessionInfo = { sessionId: string; tableNumber: number } | null;

const SessionContext = createContext<SessionInfo>(null);
const noopSubscribe = () => () => {};

export function CartProvider({
  session,
  children,
}: {
  session: SessionInfo;
  children: ReactNode;
}) {
  return (
    <SessionContext.Provider value={session}>{children}</SessionContext.Provider>
  );
}

export function useCart() {
  const session = useContext(SessionContext);
  const sessionId = session?.sessionId ?? null;

  // false on the server and during hydration, true afterwards
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const cart = useSyncExternalStore(
    subscribeCart,
    () => getCartSnapshot(sessionId),
    () => EMPTY_CART
  );

  const totals = useMemo(() => cartTotals(cart), [cart]);

  const actions = useMemo(
    () => ({
      addItem: (input: AddInput) => {
        if (sessionId) addToCart(sessionId, input);
      },
      setQuantity: (lineId: string, quantity: number) => {
        if (sessionId) setLineQuantity(sessionId, lineId, quantity);
      },
      setNote: (note: string) => {
        if (sessionId) setOrderNote(sessionId, note);
      },
      clear: () => {
        if (sessionId) clearCart(sessionId);
      },
    }),
    [sessionId]
  );

  return {
    ready,
    sessionId,
    tableNumber: session?.tableNumber ?? null,
    cart,
    ...totals,
    ...actions,
  };
}