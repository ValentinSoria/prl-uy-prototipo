import Link from "next/link";
import { StoreProvider } from "@/lib/client/store";
import { DemoBar, Toaster } from "@/components/store/Chrome";
import { currentCustomer } from "@/lib/server/services/auth";
import { IconLock } from "@/components/ui/icons";

/** Layout de compra: sin distracciones (sin menú ni promociones), con salida clara a la bolsa. */
export default async function CheckoutLayout({ children }: { children: React.ReactNode }) {
  const customer = await currentCustomer();
  return (
    <StoreProvider loggedIn={!!customer}>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:bg-paper focus:px-4 focus:py-2">Saltar al contenido</a>
      <DemoBar />
      <header className="border-b border-line bg-ivory">
        <div className="container-x flex h-[var(--header-h)] items-center justify-between gap-4">
          <Link href="/bolsa" aria-label="Volver a la bolsa" className="link-underline whitespace-nowrap text-[13px]"><span aria-hidden="true">← </span><span className="sm:hidden">Bolsa</span><span className="max-sm:hidden">Volver a la bolsa</span></Link>
          <Link href="/" aria-label="Polo Ralph Lauren Uruguay — inicio" className="whitespace-nowrap font-display text-[14px] tracking-[0.22em] text-navy-900 sm:text-[18px]">POLO RALPH LAUREN</Link>
          <span className="flex items-center gap-1.5 text-[12px] text-muted"><IconLock size={16} /><span className="max-sm:sr-only">Compra segura</span></span>
        </div>
      </header>
      {/* El alto mínimo deja el pie fuera de la primera pantalla: el checkout depende de la bolsa (localStorage) y su alto final recién se conoce al hidratar; así el cambio no desplaza contenido visible. */}
      <main id="contenido" className="container-x min-h-[calc(100svh-var(--header-h))] pb-20 pt-8">{children}</main>
      <footer className="border-t border-line py-6 text-[12.5px] text-muted">
        <div className="container-x flex flex-wrap gap-x-5 gap-y-2">
          <Link href="/terminos" className="hover:underline">Términos y condiciones</Link>
          <Link href="/privacidad" className="hover:underline">Privacidad</Link>
          <Link href="/cambios-y-devoluciones" className="hover:underline">Cambios y devoluciones</Link>
          <Link href="/contacto" className="hover:underline">Ayuda</Link>
          <span className="ml-auto">Prototipo comercial privado · sin cobros reales</span>
        </div>
      </footer>
      <Toaster />
    </StoreProvider>
  );
}
