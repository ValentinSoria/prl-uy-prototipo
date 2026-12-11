import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { SizeGuideTable } from "@/components/product/SizeGuide";
import { SIZE_CHARTS } from "@/data/size-charts";

export const metadata: Metadata = { title: "Guía de talles", description: "Cómo medir y tablas de referencia por tipo de prenda.", alternates: { canonical: "/guia-de-talles" } };

export default function Page() {
  const charts = Object.values(SIZE_CHARTS).filter((c) => c.rows.length);
  return (
    <div className="container-x pt-8">
      <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Ayuda", href: "/atencion-al-cliente" }, { label: "Guía de talles" }]} />
      <h1 className="display-lg mt-8">Guía de talles</h1>
      <p className="body-lg mt-4 max-w-2xl text-ink-soft">Medí sobre el cuerpo, con una cinta flexible y sin ajustar. Si estás entre dos talles, elegí el mayor para un calce más relajado. Cada producto indica su calce (Custom Slim Fit, Classic Fit, etc.).</p>
      <p className="mt-6 max-w-2xl border border-warning/30 bg-warning-bg p-4 text-[13.5px] text-warning">Tablas de referencia para el prototipo. Deben reemplazarse por las tablas oficiales de la marca antes de publicar.</p>
      <nav aria-label="Tablas" className="mt-10 flex flex-wrap gap-2">
        {charts.map((c) => <a key={c.id} href={`#${c.id}`} className="border border-line px-4 py-2 text-[13px] hover:border-ink">{c.title.split(" · ")[0]} · {c.title.split(" · ")[1] ?? ""}</a>)}
      </nav>
      <div className="mt-12 grid grid-cols-1 gap-16 lg:grid-cols-2">
        {charts.map((c) => <section key={c.id} id={c.id} className="scroll-mt-32"><SizeGuideTable chartId={c.id} /></section>)}
      </div>
    </div>
  );
}
