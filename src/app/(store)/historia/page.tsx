import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

export const metadata: Metadata = { title: "Historia de la marca", description: "De una colección de corbatas en Nueva York a un clásico del guardarropa.", alternates: { canonical: "/historia" } };

/**
 * Hitos de conocimiento público sobre la marca. No se relevaron en fuentes
 * oficiales durante esta etapa (ralphlauren.com no fue accesible): se marcan
 * "a validar" y deben reemplazarse por el texto institucional que provea la marca.
 */
const MILESTONES = [
  { year: "1967", text: "Ralph Lauren presenta en Nueva York una colección de corbatas anchas bajo el nombre Polo." },
  { year: "1968", text: "Nace Polo Fashions, con una línea completa de ropa masculina." },
  { year: "1971", text: "La línea se extiende a mujer y el jinete de polo aparece como emblema en las camisas." },
  { year: "1972", text: "Se lanza la camisa polo de piqué de algodón en una amplia paleta de colores, que se convertiría en el ícono de la marca." },
];

export default function Page() {
  return (
    <div className="pt-8">
      <div className="container-x"><Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: "Historia de la marca" }]} /></div>
      <header className="container-narrow mt-10 text-center">
        <p className="eyebrow text-muted">The World of Polo</p>
        <h1 className="display-xl mt-4">Un clásico americano</h1>
        <p className="body-lg mx-auto mt-6 max-w-2xl text-ink-soft">La línea toma su nombre del polo, el deporte ecuestre por excelencia. De ese universo vienen su paleta, sus materiales nobles y una manera de vestir sin estridencias, que atraviesa generaciones.</p>
      </header>
      <div className="relative mt-14 aspect-[16/9] max-h-[70vh] w-full sm:aspect-[21/9]">
        <Image src="/media/editorial/polo-chukka.jpg" alt="Tres jugadores de polo a caballo en una cancha de césped" fill priority sizes="100vw" className="object-cover" />
      </div>
      <section className="container-narrow mt-16" aria-labelledby="hitos">
        <div className="flex flex-wrap items-center gap-3"><h2 id="hitos" className="display-sm">Hitos</h2><span className="tag tag-demo">Texto a validar con la marca</span></div>
        <ol className="mt-8 border-l border-line">
          {MILESTONES.map((m) => (
            <li key={m.year} className="relative pb-10 pl-8 last:pb-0">
              <span className="absolute -left-[5px] top-2 size-[9px] rounded-full bg-navy-900" aria-hidden />
              <p className="font-display text-[34px] leading-none">{m.year}</p>
              <p className="mt-3 max-w-xl text-[16px] text-ink-soft">{m.text}</p>
            </li>
          ))}
          <li className="relative pl-8">
            <span className="absolute -left-[5px] top-2 size-[9px] rounded-full bg-navy-900" aria-hidden />
            <p className="font-display text-[34px] leading-none">Hoy</p>
            <p className="mt-3 max-w-xl text-[16px] text-ink-soft">Polo Ralph Lauren tiene su tienda en Boulevard Punta Carretas Shopping, en Montevideo, con las colecciones de hombre y mujer.</p>
          </li>
        </ol>
      </section>
      <section className="mt-20 grid gap-2 sm:grid-cols-2" aria-label="Imágenes">
        <div className="relative aspect-[4/5]"><Image src="/media/editorial/picadero.jpg" alt="Jinete en un picadero cubierto con grandes ventanales" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" /></div>
        <div className="relative aspect-[4/5]"><Image src="/media/editorial/velero.jpg" alt="Hombre a bordo de un velero navegando cerca de la costa" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" /></div>
      </section>
      <section className="container-narrow mt-16 text-center">
        <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight">Los clásicos, siempre vigentes.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/polo-classics" className="btn btn-primary">Polo Classics</Link><Link href="/nuestra-tienda" className="btn btn-secondary">Nuestra tienda</Link></div>
      </section>
    </div>
  );
}
