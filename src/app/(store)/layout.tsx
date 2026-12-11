import { StoreProvider } from "@/lib/client/store";
import { ThirdPartyTags } from "@/components/store/ThirdPartyTags";
import { Header, type NavItem } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { AnnouncementBar, ConsentBanner, DemoBar, RevealObserver, Toaster } from "@/components/store/Chrome";
import { MiniBag } from "@/components/cart/MiniBag";
import { QuickViewHost } from "@/components/product/QuickViewHost";
import { getCategories, getCollections } from "@/lib/server/repositories/catalog";
import { getContent, getSettings } from "@/lib/server/repositories/settings";
import { currentCustomer } from "@/lib/server/services/auth";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [categories, collections, content, settings, customer] = await Promise.all([getCategories(), getCollections(), getContent(), getSettings(), currentCustomer()]);
  const dept = (key: "hombre" | "mujer" | "accesorios", label: string, images: NonNullable<NavItem["mega"]>["images"]): NavItem => ({
    key, label, href: `/${key}`,
    mega: {
      key, label, href: `/${key}`,
      columns: [
        { title: "Categorías", links: [{ label: `Ver todo ${label}`, href: `/${key}` }, ...categories.filter((c) => c.department === key && c.count > 0).map((c) => ({ label: c.name, href: `/${key}/${c.slug}` }))] },
        { title: "Destacados", links: [
          { label: "Novedades", href: `/novedades?departamento=${key}` },
          { label: "Polo Classics", href: `/polo-classics?departamento=${key}` },
          ...collections.filter((c) => c.featured && c.id !== "polo-classics").map((c) => ({ label: c.name, href: `/colecciones/${c.slug}` })),
        ] },
      ],
      images,
    },
  });
  const nav: NavItem[] = [
    dept("hombre", "Hombre", [
      { src: "/media/editorial/tenis-hombre.jpg", alt: "Hombre con raqueta de tenis sentado junto a una pared blanca", caption: "Lo nuevo para él", href: "/novedades?departamento=hombre" },
      { src: "/media/editorial/hero-hombre-polo.jpg", alt: "Hombre con polo blanco de manga corta", caption: "Polo Classics", href: "/polo-classics?departamento=hombre" },
    ]),
    dept("mujer", "Mujer", [
      { src: "/media/editorial/mujer-camisa-mar.jpg", alt: "Mujer con camisa blanca frente al mar", caption: "Lino y piqué de verano", href: "/colecciones/lino" },
      { src: "/media/editorial/tenis-mujer.jpg", alt: "Mujer con vestido blanco y raqueta en una cancha de tenis", caption: "Lo nuevo para ella", href: "/novedades?departamento=mujer" },
    ]),
    dept("accesorios", "Accesorios", [
      { src: "/media/editorial/cinto.jpg", alt: "Detalle de un cinto de cuero marrón", caption: "Cuero, lona y sarga", href: "/accesorios" },
      { src: "/media/editorial/accesorios-chinos.jpg", alt: "Pantalón chino, sweater, cinto de cuero y botas sobre fondo azul", caption: "Novedades en accesorios", href: "/novedades?departamento=accesorios" },
    ]),
    { key: "novedades", label: "Novedades", href: "/novedades" },
    { key: "colecciones", label: "Colecciones", href: "/colecciones" },
    { key: "classics", label: "Polo Classics", href: "/polo-classics" },
    { key: "tienda", label: "Nuestra tienda", href: "/nuestra-tienda", wide: true },
  ];
  const payments = settings.payments.methods.filter((m) => m.enabled).map((m) => m.label);
  const messages = content.announcement.enabled ? content.announcement.messages : [];

  return (
    <StoreProvider loggedIn={!!customer}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:bg-paper focus:px-4 focus:py-2">Saltar al contenido</a>
      <div data-top-bars>
        <DemoBar />
        <AnnouncementBar messages={messages} />
      </div>
      <Header nav={nav} customerName={customer?.first_name ?? null} />
      <main id="contenido" tabIndex={-1} className="min-h-[60vh] focus:outline-none">{children}</main>
      <Footer payments={payments} />
      <div aria-hidden className="h-[var(--tabbar-h)] lg:hidden" />
      <MiniBag freeShippingThreshold={settings.shipping.freeShippingThreshold} />
      <QuickViewHost />
      <Toaster />
      <ConsentBanner />
      <ThirdPartyTags />
      <RevealObserver />
    </StoreProvider>
  );
}
