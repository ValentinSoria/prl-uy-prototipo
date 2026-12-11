import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProduct, getSummariesByIds } from "@/lib/server/repositories/catalog";
import { getSettings, listLocations } from "@/lib/server/repositories/settings";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ProductDetail, RecentlyViewed } from "@/components/product/ProductDetail";
import { SizeGuideTable } from "@/components/product/SizeGuide";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EditorialCarousel } from "@/components/home/EditorialCarousel";
import { RevealText } from "@/components/motion/RevealText";
import { formatPrice } from "@/lib/utils";
import { siteUrl } from "@/lib/site";

const DEPT = { hombre: "Hombre", mujer: "Mujer", accesorios: "Accesorios" } as const;

export async function generateMetadata(props: PageProps<"/producto/[slug]">): Promise<Metadata> {
  const p = await getProduct({ slug: (await props.params).slug });
  if (!p) return { title: "Producto no encontrado" };
  const img = p.colors[0]?.images[0]?.url;
  return {
    title: `${p.name}${p.fit ? ` ${p.fit}` : ""}`,
    description: p.description.slice(0, 160),
    alternates: { canonical: `/producto/${p.slug}` },
    openGraph: { title: p.name, description: p.description.slice(0, 160), images: img ? [{ url: img }] : undefined, type: "website" },
  };
}

export default async function ProductPage(props: PageProps<"/producto/[slug]">) {
  const [{ slug }, sp] = await Promise.all([props.params, props.searchParams]);
  const product = await getProduct({ slug });
  if (!product) notFound();
  const [settings, locations, related, look] = await Promise.all([getSettings(), listLocations(true), getSummariesByIds(product.relatedIds), getSummariesByIds(product.completeLookIds)]);
  const store = locations.find((l) => l.kind === "store" && l.pickup_enabled);
  const initialColor = typeof sp.color === "string" ? sp.color : undefined;
  const costs = settings.shipping.zones.flatMap((z) => Object.values(z.methods).filter((m) => m.enabled).map((m) => m.cost));
  const interestFree = Math.max(1, ...settings.payments.methods.filter((m) => m.enabled && m.kind === "card").map((m) => m.installments?.interestFree ?? 1));
  const site = siteUrl();

  const ld = {
    "@context": "https://schema.org", "@type": "ProductGroup", name: product.name, description: product.description, productGroupID: product.id,
    brand: { "@type": "Brand", name: "Polo Ralph Lauren" }, variesBy: ["https://schema.org/color", "https://schema.org/size"],
    hasVariant: product.variants.slice(0, 60).map((v) => {
      const c = product.colors.find((x) => x.id === v.colorId)!;
      return {
        "@type": "Product", sku: v.sku, name: `${product.name} ${c.name} ${v.size}`, color: c.name, size: v.size, image: c.images[0] ? `${site}${c.images[0].url}` : undefined,
        offers: { "@type": "Offer", price: v.price, priceCurrency: "UYU", availability: v.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `${site}/producto/${product.slug}?color=${c.code}` },
      };
    }),
  };

  const accordions = [
    { title: "Descripción y detalles", open: true, content: <><p>{product.description}</p>{product.details.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5">{product.details.map((d) => <li key={d}>{d}</li>)}</ul>}</> },
    { title: "Composición y cuidados", content: <>{product.composition && <p><strong className="font-semibold text-ink">Composición:</strong> {product.composition}</p>}{product.care.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5">{product.care.map((c) => <li key={c}>{c}</li>)}</ul>}</> },
    { title: "Envíos, retiros y cambios", content: (
      <ul className="space-y-2">
        {settings.pickup.enabled && store && <li><strong className="font-semibold text-ink">Retiro en tienda {settings.pickup.free ? "sin costo" : formatPrice(settings.pickup.cost)}:</strong> {store.name}. Te avisamos por correo cuando esté listo.</li>}
        {costs.length > 0 && <li><strong className="font-semibold text-ink">Envío a domicilio:</strong> desde {formatPrice(Math.min(...costs))} según la zona{settings.shipping.freeShippingThreshold ? `; sin costo en compras desde ${formatPrice(settings.shipping.freeShippingThreshold)}` : ""}.</li>}
        <li><strong className="font-semibold text-ink">Cambios:</strong> hasta {settings.policies.exchangeDays} días, en la tienda o desde tu pedido online.</li>
        <li><Link href="/envios-y-retiros" className="link-text">Ver condiciones</Link> <span className="text-muted">(valores de demostración)</span></li>
      </ul>
    ) },
  ];

  return (
    <>
      <div className="container-x pt-5 sm:pt-8">
        <Breadcrumbs items={[{ label: "Inicio", href: "/" }, { label: DEPT[product.department], href: `/${product.department}` }, { label: product.categoryName, href: `/${product.department}/${product.categorySlug}` }, { label: product.name }]} />
        <div className="mt-5 sm:mt-8">
          <ProductDetail
            product={product}
            initialColor={initialColor}
            sizeGuide={<SizeGuideTable chartId={product.sizeChart ?? ""} />}
            accordions={accordions}
            settings={{
              pickupEnabled: settings.pickup.enabled && !!store, pickupFree: settings.pickup.free, readyFromStoreText: settings.pickup.readyFromStoreText,
              readyFromWarehouseText: settings.pickup.readyFromWarehouseText, storeName: "Boulevard Punta Carretas", exchangeDays: settings.policies.exchangeDays,
              freeShippingThreshold: settings.shipping.freeShippingThreshold, minShippingCost: costs.length ? Math.min(...costs) : null, interestFree,
            }}
          />
        </div>
      </div>
      {look.length > 0 && (
        <section aria-labelledby="completa" className="container-x pt-24 sm:pt-32">
          <div className="grid gap-10 border-t border-line pt-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-[calc(var(--header-h)+32px)]">
                <p className="index-label text-muted" data-index="—" data-reveal="fade"><span>Shop the Look</span></p>
                <RevealText id="completa" text="Completá el *look*" className="display-lg mt-5" />
                <p data-reveal="fade" className="mt-5 max-w-sm text-ink-soft">Piezas pensadas para combinar con {product.name.toLowerCase()}. Elegí color y talle desde cada prenda, sin salir de esta página.</p>
                <p data-reveal="fade" className="mt-6 text-[14px] text-muted">Con esta prenda, el look completo suma <span className="text-ink tabular">{formatPrice(product.price + look.reduce((t, p) => t + p.price, 0))}</span>.</p>
              </div>
            </div>
            <ul data-reveal="stagger" className="grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-6 lg:col-span-8 lg:grid-cols-3">
              {look.map((p, i) => <li key={p.id} className="min-w-0"><ProductCard product={p} listName="Completá el look" index={i} /></li>)}
            </ul>
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="pt-24 sm:pt-32">
          <div className="container-x flex items-end justify-between gap-6">
            <div>
              <p className="index-label text-muted" data-index="—" data-reveal="fade"><span>Para seguir mirando</span></p>
              <RevealText id="relacionados" text="También te puede interesar" className="display-md mt-4" />
            </div>
          </div>
          <div className="mt-10">
            <EditorialCarousel label="Productos relacionados">
              {related.map((p, i) => <ProductCard key={p.id} product={p} listName="Relacionados" index={i} />)}
            </EditorialCarousel>
          </div>
        </section>
      )}
      <RecentlyViewed excludeId={product.id} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </>
  );
}
