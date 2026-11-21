export type CartLine = {
  id: string;
  menuItemId: string;
  name: string;
  pricePaise: number; // display only, the server re-prices at order time
  quantity: number;
  note: string;
};

export type CartState = { lines: CartLine[]; orderNote: string };

export type AddInput = {
  menuItemId: string;
  name: string;
  pricePaise: number;
  quantity: number;
  note: string;
};

export const EMPTY_CART: CartState = { lines: [], orderNote: "" };

const MAX_QTY = 20;
const KEY_PREFIX = "eo_cart_";

let cachedSessionId: string | null = null;
let cached: CartState = EMPTY_CART;
const listeners = new Set<() => void>();

function isValidLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const l = value as Record<string, unknown>;
  return (
    typeof l.id === "string" &&
    typeof l.menuItemId === "string" &&
    typeof l.name === "string" &&
    typeof l.pricePaise === "number" &&
    typeof l.quantity === "number" &&
    typeof l.note === "string"
  );
}

function readFromStorage(sessionId: string): CartState {
  try {
    // Delete carts that belong to older sessions.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith(KEY_PREFIX) && key !== KEY_PREFIX + sessionId) {
        localStorage.removeItem(key);
      }
    }

    const raw = localStorage.getItem(KEY_PREFIX + sessionId);
    if (!raw) return EMPTY_CART;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY_CART;
    const p = parsed as { lines?: unknown; orderNote?: unknown };
    if (!Array.isArray(p.lines)) return EMPTY_CART;

    return {
      lines: p.lines.filter(isValidLine),
      orderNote: typeof p.orderNote === "string" ? p.orderNote : "",
    };
  } catch {
    return EMPTY_CART;
  }
}

export function getCartSnapshot(sessionId: string | null): CartState {
  if (!sessionId) return EMPTY_CART;
  if (cachedSessionId !== sessionId) {
    cachedSessionId = sessionId;
    cached = readFromStorage(sessionId);
  }
  return cached;
}

export function subscribeCart(listener: () => void): () => void {
  listeners.add(listener);

  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith(KEY_PREFIX)) {
      cachedSessionId = null; // force a re-read from storage
      listener();
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function commit(sessionId: string, next: CartState) {
  cachedSessionId = sessionId;
  cached = next;
  try {
    localStorage.setItem(KEY_PREFIX + sessionId, JSON.stringify(next));
  } catch {
    // Storage unavailable: the cart still works until the page reloads.
  }
  listeners.forEach((l) => l());
}

export function addToCart(sessionId: string, input: AddInput) {
  const current = getCartSnapshot(sessionId);
  const note = input.note.trim().slice(0, 140);
  const id = `${input.menuItemId}:${note}`;
  const existing = current.lines.find((l) => l.id === id);

  const lines = existing
    ? current.lines.map((l) =>
        l.id === id
          ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + input.quantity) }
          : l
      )
    : [
        ...current.lines,
        {
          id,
          menuItemId: input.menuItemId,
          name: input.name,
          pricePaise: input.pricePaise,
          quantity: Math.min(MAX_QTY, input.quantity),
          note,
        },
      ];

  commit(sessionId, { ...current, lines });
}

export function setLineQuantity(
  sessionId: string,
  lineId: string,
  quantity: number
) {
  const current = getCartSnapshot(sessionId);
  const lines =
    quantity <= 0
      ? current.lines.filter((l) => l.id !== lineId)
      : current.lines.map((l) =>
          l.id === lineId ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l
        );
  commit(sessionId, { ...current, lines });
}

export function setOrderNote(sessionId: string, note: string) {
  const current = getCartSnapshot(sessionId);
  commit(sessionId, { ...current, orderNote: note.slice(0, 280) });
}

export function clearCart(sessionId: string) {
  commit(sessionId, EMPTY_CART);
}

export function cartTotals(state: CartState) {
  let itemCount = 0;
  let subtotalPaise = 0;
  for (const l of state.lines) {
    itemCount += l.quantity;
    subtotalPaise += l.quantity * l.pricePaise;
  }
  return { itemCount, subtotalPaise };
}