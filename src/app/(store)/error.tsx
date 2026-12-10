"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function StoreError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.warn("[store] error de renderizado", error.digest ?? ""); }, [error]);
  return (
    <div className="container-narrow py-24 text-center">
      <p className="eyebrow text-muted">Algo salió mal</p>
      <h1 className="display-lg mt-4">No pudimos cargar esta página</h1>
      <p className="body-lg mx-auto mt-4 max-w-md text-ink-soft">Probá de nuevo en unos segundos. Tu bolsa está guardada.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn btn-primary">Reintentar</button>
        <Link href="/" className="btn btn-secondary">Ir al inicio</Link>
      </div>
      {error.digest && <p className="mt-8 text-[12px] text-muted">Referencia: {error.digest}</p>}
    </div>
  );
}
