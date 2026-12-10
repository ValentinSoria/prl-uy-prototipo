"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="es-UY">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f7f4ee", color: "#141a26", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0, textAlign: "center" }}>
        <div>
          <h1 style={{ fontWeight: 400, fontSize: 28 }}>No pudimos cargar el sitio</h1>
          <button type="button" onClick={reset} style={{ marginTop: 24, padding: "12px 24px", background: "#0e1a2f", color: "#f7f4ee", border: 0, cursor: "pointer" }}>Reintentar</button>
        </div>
      </body>
    </html>
  );
}
