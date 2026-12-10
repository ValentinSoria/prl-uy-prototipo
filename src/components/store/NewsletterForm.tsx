"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/client/analytics";
import { cx } from "@/lib/utils";

export function NewsletterForm({ tone = "light", source = "footer" }: { tone?: "light" | "dark"; source?: string }) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  const dark = tone === "dark";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!consent) { setErr("Marcá la casilla de consentimiento para suscribirte."); return; }
    setState("loading");
    const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, consent: true, source }) }).catch(() => null);
    const d = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(d?.error ?? "No pudimos suscribirte. Probá de nuevo."); setState("idle"); return; }
    track("newsletter_signup", { method: source });
    setState("done");
  }

  if (state === "done") return <p className={cx("text-[15px]", dark ? "text-ivory" : "text-ink")} role="status">Listo. Te vamos a escribir con las novedades de la temporada.</p>;

  return (
    <form onSubmit={submit} noValidate className="w-full">
      <div className={cx("flex border-b", dark ? "border-ivory/70" : "border-ink")}>
        <label htmlFor={`nl-${source}`} className="sr-only">Correo electrónico</label>
        <input id={`nl-${source}`} type="email" required autoComplete="email" placeholder="Tu correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)}
          aria-invalid={!!err} aria-describedby={err ? `nl-err-${source}` : undefined}
          className={cx("min-w-0 flex-1 bg-transparent py-3 text-[15px] focus:outline-none", dark ? "text-ivory placeholder:text-ivory/60" : "placeholder:text-stone")} />
        <button type="submit" disabled={state === "loading"} className={cx("label-caps px-1 py-3", dark ? "text-ivory" : "text-ink")}>{state === "loading" ? "Enviando…" : "Suscribirme"}</button>
      </div>
      <label className={cx("mt-3 flex gap-2.5 text-[12.5px] leading-snug", dark ? "text-ivory/85" : "text-muted")}>
        <input type="checkbox" className="check" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Acepto recibir comunicaciones comerciales y la <Link href="/privacidad" className="underline underline-offset-2">política de privacidad</Link>. Puedo darme de baja cuando quiera.</span>
      </label>
      {err && <p id={`nl-err-${source}`} className={cx("mt-2 text-[13px]", dark ? "text-[#f3c1b9]" : "text-error")} role="alert">{err}</p>}
    </form>
  );
}
