import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/admin";
import { Card, PageHeader } from "@/components/admin/ui";
import { ImportForm } from "./ImportForm";

export const metadata: Metadata = { title: "Importar y exportar" };

export default async function Page() {
  await requireAdmin("import", "/admin/importar");
  return (
    <div className="max-w-4xl">
      <PageHeader title="Importar y exportar" description="Actualizaciones masivas por planilla. Cada importación queda registrada en Auditoría y en el historial de inventario." />
      <Card title="Exportar">
        <div className="flex flex-wrap gap-3">
          <a href="/admin/exportar/productos" className="btn btn-secondary btn-sm">Productos y variantes</a>
          <a href="/admin/exportar/inventario" className="btn btn-secondary btn-sm">Inventario</a>
          <a href="/admin/exportar/pedidos" className="btn btn-secondary btn-sm">Pedidos</a>
        </div>
        <p className="mt-3 text-[12.5px] text-muted">Archivos CSV en UTF-8, compatibles con Excel y Google Sheets. Contienen datos personales de clientes (pedidos): manejalos según la política de privacidad.</p>
      </Card>
      <Card title="Importar" className="mt-6">
        <ImportForm />
        <div className="mt-6 grid gap-4 border-t border-line pt-4 text-[13px] sm:grid-cols-2">
          <div>
            <p className="font-semibold">Stock</p>
            <pre className="mt-2 overflow-x-auto bg-cream p-3 text-[12px]">sku,location_id,on_hand{"\n"}PRL-HPOLOCSF-NAVY-M,punta-carretas,4{"\n"}PRL-HPOLOCSF-NAVY-M,deposito,12</pre>
            <p className="mt-2 text-muted">Fija el stock físico. No puede quedar por debajo de lo reservado por pedidos en curso.</p>
          </div>
          <div>
            <p className="font-semibold">Precios</p>
            <pre className="mt-2 overflow-x-auto bg-cream p-3 text-[12px]">sku,price{"\n"}PRL-HPOLOCSF-NAVY-M,5490</pre>
            <p className="mt-2 text-muted">Precio en pesos uruguayos, IVA incluido, sin decimales. Si coincide con el precio del producto, la variante vuelve a usar ese precio.</p>
          </div>
        </div>
        <p className="mt-4 text-[12.5px] text-muted">La carga masiva de productos nuevos (con fotos y descripciones) se resuelve mejor con la integración al ERP o sistema de stock de la tienda: pendiente de definir.</p>
      </Card>
    </div>
  );
}
