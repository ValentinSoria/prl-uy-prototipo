import type { Metadata } from "next";
import Link from "next/link";
import { q } from "@/lib/server/db/client";
import { AccountShell, requireCustomer } from "@/components/account/AccountShell";
import { AddressForm, type AddressValues } from "@/components/account/AccountForms";
import { defaultAddressAction, deleteAddressAction } from "../actions";
import { IconCheck } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Mis direcciones", robots: { index: false } };

interface AddrRow { id: string; label: string | null; first_name: string; last_name: string; phone: string | null; department: string; city: string; street: string; number: string; apartment: string | null; postal_code: string | null; notes: string | null; is_default: boolean }

export default async function Page(props: PageProps<"/cuenta/direcciones">) {
  const c = await requireCustomer("/cuenta/direcciones");
  const sp = await props.searchParams;
  const rows = await q<AddrRow>("select * from customer_addresses where customer_id = $1 order by is_default desc, created_at desc", [c.id]);
  const toValues = (a: AddrRow): AddressValues => ({ id: a.id, label: a.label ?? "", firstName: a.first_name, lastName: a.last_name, phone: a.phone ?? "", department: a.department, city: a.city, street: a.street, number: a.number, apartment: a.apartment ?? "", postalCode: a.postal_code ?? "", notes: a.notes ?? "", isDefault: a.is_default });
  const editing = typeof sp.editar === "string" ? rows.find((r) => r.id === sp.editar) : undefined;
  const creating = sp.nueva === "1";

  if (editing || creating) {
    return (
      <AccountShell active="/cuenta/direcciones" title={editing ? "Editar dirección" : "Nueva dirección"} crumb="Direcciones">
        <div className="mt-8 max-w-2xl"><AddressForm address={editing ? toValues(editing) : { id: "", label: "", firstName: c.first_name ?? "", lastName: c.last_name ?? "", phone: c.phone ?? "", department: "Montevideo", city: "", street: "", number: "", apartment: "", postalCode: "", notes: "", isDefault: rows.length === 0 }} /></div>
      </AccountShell>
    );
  }

  return (
    <AccountShell active="/cuenta/direcciones" title="Mis direcciones" crumb="Direcciones">
      {sp.guardada && <p className="mt-6 flex gap-2 border border-success/30 bg-success-bg p-3 text-[14px] text-success" role="status"><IconCheck size={18} />Guardamos la dirección.</p>}
      <p className="mt-3 text-ink-soft">Las usás para completar el envío en un paso durante la compra.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {rows.map((a) => (
          <article key={a.id} className="flex flex-col border border-line p-5 text-[14px]">
            <p className="flex items-center gap-2"><span className="font-medium">{a.label || "Dirección"}</span>{a.is_default && <span className="tag">Principal</span>}</p>
            <p className="mt-2 text-ink-soft">{a.first_name} {a.last_name}<br />{a.street} {a.number}{a.apartment ? `, ap. ${a.apartment}` : ""}<br />{a.city}, {a.department}{a.postal_code ? ` · CP ${a.postal_code}` : ""}<br />{a.phone}</p>
            <div className="mt-auto flex flex-wrap gap-4 pt-5 text-[13px]">
              <Link href={`/cuenta/direcciones?editar=${a.id}`} className="link-text">Editar</Link>
              {!a.is_default && <form action={defaultAddressAction}><input type="hidden" name="id" value={a.id} /><button type="submit" className="link-text">Usar como principal</button></form>}
              <form action={deleteAddressAction}><input type="hidden" name="id" value={a.id} /><button type="submit" className="link-text text-error">Eliminar</button></form>
            </div>
          </article>
        ))}
        {rows.length < 10 && (
          <Link href="/cuenta/direcciones?nueva=1" className="grid min-h-40 place-items-center border border-dashed border-line-strong p-5 text-[14px] transition-colors hover:border-ink">+ Agregar dirección</Link>
        )}
      </div>
    </AccountShell>
  );
}
