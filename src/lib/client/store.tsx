"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { CartLine } from "@/lib/commerce/types";
import { track } from "./analytics";

/**
 * Estado del cliente persistido en localStorage (sobrevive a recargas y se
 * sincroniza entre pestañas). El servidor SIEMPRE revalida precio y stock
 * (/api/cart/quote y /api/checkout/order): el navegador solo guarda ids y cantidades.
 */
const KEYS = { cart: "prl.cart.v1", saved: "prl.saved.v1", fav: "prl.fav.v1", recent: "prl.recent.v1", promo: "prl.promo.v1" } as const;
type Key = keyof typeof KEYS;
interface Snapshot { cart: CartLine[]; saved: CartLine[]; fav: string[]; recent: string[]; promo: string | null }

const EMPTY: Snapshot = { cart: [], saved: [], fav: [], recent: [], promo: null };
let snapshot: Snapshot = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function load() {
  snapshot = {
    cart: sanitizeLines(read(KEYS.cart, [])),
    saved: sanitizeLines(read(KEYS.saved, [])),
    fav: read<string[]>(KEYS.fav, []).filter((x) => typeof x === "string").slice(0, 200),
    recent: read<string[]>(KEYS.recent, []).filter((x) => typeof x === "string").slice(0, 12),
    promo: read<string | null>(KEYS.promo, null),
  };
  loaded = true;
}
function sanitizeLines(v: unknown): CartLine[] {
  if (!Array.isArray(v)) return [];
  return v.filter((l) => l && typeof l.variantId === "string" && Number.isFinite(l.qty)).map((l) => ({ variantId: l.variantId, qty: Math.max(1, Math.min(10, Math.floor(l.qty))) })).slice(0, 30);
}
function set<K extends Key>(key: K, value: Snapshot[K]) {
  snapshot = { ...snapshot, [key]: value };
  try {
    localStorage.setItem(KEYS[key], JSON.stringify(value));
  } catch {
    /* almacenamiento lleno o bloqueado: el estado sigue en memoria */
  }
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  if (!loaded) load();
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key && Object.values(KEYS).includes(e.key as (typeof KEYS)[Key])) {
      load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
const getSnapshot = () => {
  if (!loaded) load();
  return snapshot;
};
const getServerSnapshot = () => EMPTY;

// ── Contexto ─────────────────────────────────────────────────
export interface Toast { id: number; message: string; tone?: "default" | "error"; action?: { label: string; href?: string; onClick?: () => void } }

interface StoreCtx extends Snapshot {
  hydrated: boolean;
  loggedIn: boolean;
  count: number;
  addToCart: (variantId: string, qty?: number, meta?: { name: string; price: number; productId: string }) => void;
  setQty: (variantId: string, qty: number) => void;
  removeLine: (variantId: string) => void;
  replaceVariant: (from: string, to: string) => void;
  saveForLater: (variantId: string) => void;
  moveToCart: (variantId: string) => void;
  removeSaved: (variantId: string) => void;
  clearCart: () => void;
  setPromo: (code: string | null) => void;
  toggleFavorite: (productId: string, name?: string) => boolean;
  isFavorite: (productId: string) => boolean;
  addRecent: (productId: string) => void;
  bagOpen: boolean;
  openBag: () => void;
  closeBag: () => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
}

const Ctx = createContext<StoreCtx | null>(null);

export function StoreProvider({ children, loggedIn }: { children: ReactNode; loggedIn: boolean }) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const [bagOpen, setBagOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = ++toastId.current;
    setToasts((cur) => [...cur.slice(-2), { ...t, id }]);
    window.setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), 4500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((cur) => cur.filter((x) => x.id !== id)), []);

  // Favoritos de clientes registrados: se fusionan con la cuenta al ingresar.
  const synced = useRef(false);
  useEffect(() => {
    if (!loggedIn || synced.current || !hydrated) return;
    synced.current = true;
    fetch("/api/account/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: getSnapshot().fav, mode: "merge" }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ids?: string[] } | null) => d?.ids && set("fav", d.ids))
      .catch(() => undefined);
  }, [loggedIn, hydrated]);
  const pushFavorites = useCallback((ids: string[]) => {
    if (!loggedIn) return;
    fetch("/api/account/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids, mode: "replace" }) }).catch(() => undefined);
  }, [loggedIn]);

  const value = useMemo<StoreCtx>(() => ({
    ...snap,
    hydrated,
    loggedIn,
    count: snap.cart.reduce((a, l) => a + l.qty, 0),
    addToCart(variantId, qty = 1, meta) {
      const cur = getSnapshot().cart;
      const existing = cur.find((l) => l.variantId === variantId);
      const next = existing
        ? cur.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(10, l.qty + qty) } : l))
        : [...cur, { variantId, qty: Math.min(10, qty) }];
      set("cart", next);
      if (meta) track("add_to_cart", { currency: "UYU", value: meta.price * qty, items: [{ item_id: meta.productId, item_variant: variantId, item_name: meta.name, price: meta.price, quantity: qty }] });
    },
    setQty(variantId, qty) {
      set("cart", getSnapshot().cart.map((l) => (l.variantId === variantId ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l)));
    },
    removeLine(variantId) {
      set("cart", getSnapshot().cart.filter((l) => l.variantId !== variantId));
      track("remove_from_cart", { items: [{ item_variant: variantId }] });
    },
    replaceVariant(from, to) {
      const cur = getSnapshot().cart;
      const line = cur.find((l) => l.variantId === from);
      if (!line || from === to) return;
      const other = cur.find((l) => l.variantId === to);
      const next = other
        ? cur.filter((l) => l.variantId !== from).map((l) => (l.variantId === to ? { ...l, qty: Math.min(10, l.qty + line.qty) } : l))
        : cur.map((l) => (l.variantId === from ? { ...l, variantId: to } : l));
      set("cart", next);
    },
    saveForLater(variantId) {
      const cur = getSnapshot();
      const line = cur.cart.find((l) => l.variantId === variantId);
      if (!line) return;
      set("cart", cur.cart.filter((l) => l.variantId !== variantId));
      set("saved", [line, ...cur.saved.filter((l) => l.variantId !== variantId)].slice(0, 30));
    },
    moveToCart(variantId) {
      const cur = getSnapshot();
      const line = cur.saved.find((l) => l.variantId === variantId);
      if (!line) return;
      set("saved", cur.saved.filter((l) => l.variantId !== variantId));
      const existing = cur.cart.find((l) => l.variantId === variantId);
      set("cart", existing ? cur.cart.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(10, l.qty + line.qty) } : l)) : [...cur.cart, line]);
    },
    removeSaved(variantId) {
      set("saved", getSnapshot().saved.filter((l) => l.variantId !== variantId));
    },
    clearCart() {
      set("cart", []);
      set("promo", null);
    },
    setPromo(code) {
      set("promo", code);
    },
    toggleFavorite(productId, name) {
      const cur = getSnapshot().fav;
      const has = cur.includes(productId);
      const next = has ? cur.filter((x) => x !== productId) : [productId, ...cur];
      set("fav", next);
      pushFavorites(next);
      if (!has) track("add_to_wishlist", { items: [{ item_id: productId, item_name: name }] });
      return !has;
    },
    isFavorite: (productId) => snap.fav.includes(productId),
    addRecent(productId) {
      const cur = getSnapshot().recent;
      if (cur[0] === productId) return;
      set("recent", [productId, ...cur.filter((x) => x !== productId)].slice(0, 12));
    },
    bagOpen,
    openBag: () => setBagOpen(true),
    closeBag: () => setBagOpen(false),
    toasts,
    toast,
    dismissToast,
  }), [snap, hydrated, loggedIn, bagOpen, toasts, toast, dismissToast, pushFavorites]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useStore fuera de StoreProvider");
  return c;
}
