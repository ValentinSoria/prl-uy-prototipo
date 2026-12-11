/** Transición de entrada entre páginas de la tienda: el contenido se asienta en lugar de aparecer de golpe. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
