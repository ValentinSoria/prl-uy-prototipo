import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-narrow py-24 text-center">
      <p className="eyebrow text-muted">Error 404</p>
      <h1 className="display-lg mt-4">No encontramos esta página</h1>
      <p className="body-lg mx-auto mt-4 max-w-md text-ink-soft">Puede que el enlace haya cambiado o que el producto ya no esté disponible.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Ir al inicio</Link>
        <Link href="/novedades" className="btn btn-secondary">Ver novedades</Link>
      </div>
    </div>
  );
}
