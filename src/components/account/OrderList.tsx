import Link from "next/link";
import { ORDER_STATUS_LABEL } from "@/lib/commerce/rules";
import type { OrderStatus } from "@/lib/commerce/types";
import { formatDate, formatPrice } from "@/lib/utils";

export interface OrderSummary { number: string; access_token: string; status: OrderStatus; total: number; created_at: string; fulfillment: string; items: number }

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((o) => (
        <li key={o.number}>
          <Link href={`/pedidos/${o.access_token}`} className="group grid grid-cols-2 gap-2 py-5 text-[14px] sm:grid-cols-[1.2fr_1fr_1.2fr_1fr_auto] sm:items-center">
            <span className="font-medium">{o.number}</span>
            <span className="text-muted sm:text-ink-soft">{formatDate(o.created_at)}</span>
            <span>{ORDER_STATUS_LABEL[o.status]}</span>
            <span className="tabular">{formatPrice(o.total)} · {o.items} {o.items === 1 ? "artículo" : "artículos"}</span>
            <span className="text-[13px] underline-offset-4 group-hover:underline">Ver detalle</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const ORDER_SUMMARY_SQL = `select o.number, o.access_token, o.status, o.total, o.created_at, o.fulfillment,
  (select coalesce(sum(qty),0)::int from order_items i where i.order_id = o.id) as items
  from orders o where o.customer_id = $1 order by o.created_at desc`;
