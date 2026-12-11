"use client";

import Link from "next/link";
import { thirdPartyConfigured } from "./ThirdPartyTags";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/client/store";
import { CONSENT_KEY, getConsent, setConsent } from "@/lib/client/analytics";
import { IconClose } from "../ui/icons";
import { Drawer } from "../ui/Drawer";
import { cx } from "@/lib/utils";

/** Barra permanente que identifica el sitio como prototipo privado (requisito del proyecto). */
export function DemoBar() {
  return (
    <div className="bg-navy-950 text-[11.5px] leading-tight text-navy-100">
      <div className="container-x flex min-h-8 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 py-1.5 text-center">
        <span><strong className="font-semibold text-ivory">Prototipo comercial privado</strong> · No es la tienda oficial<span className="max-sm:hidden"> · Pagos en modo de prueba, sin cobros reales</span></span>
        <Link href="/prototipo" className="link-text text-ivory">Acerca del prototipo</Link>
      </div>
    </div>
  );
}

export function AnnouncementBar({ messages }: { messages: { text: string; href?: string }[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (messages.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % messages.length), 6000);
    return () => window.clearInterval(t);
  }, [messages.length, paused]);
  if (!messages.length) return null;
  const m = messages[i];
  return (
    <div className="border-b border-line bg-cream text-[12.5px] text-ink-soft" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="container-x flex min-h-9 items-center justify-center py-2 text-center" aria-live="off">
        <p key={i} className="anim-fade">
          {m.href ? <Link href={m.href} className="link-underline">{m.text}</Link> : m.text}
        </p>
      </div>
    </div>
  );
}

export function Toaster() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+16px)] z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-[calc(var(--tabbar-h)+24px)]" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cx("pointer-events-auto flex w-full max-w-md items-center gap-4 px-4 py-3 text-[14px] shadow-[0_6px_24px_-12px_rgba(12,27,54,0.45)] anim-rise", t.tone === "error" ? "bg-error text-white" : "bg-navy-900 text-ivory")}>
          <p className="flex-1">{t.message}</p>
          {t.action && (t.action.href
            ? <Link href={t.action.href} className="label-caps underline underline-offset-4" onClick={() => dismissToast(t.id)}>{t.action.label}</Link>
            : <button type="button" className="label-caps underline underline-offset-4" onClick={() => { t.action?.onClick?.(); dismissToast(t.id); }}>{t.action.label}</button>)}
          <button type="button" aria-label="Cerrar aviso" onClick={() => dismissToast(t.id)} className="-mr-1 grid size-8 place-items-center opacity-80 hover:opacity-100"><IconClose size={16} /></button>
        </div>
      ))}
    </div>
  );
}

/** Aviso de cookies discreto: esenciales siempre; medición y marketing solo con consentimiento. */
export function ConsentBanner() {
  const [show, setShow] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);
  useEffect(() => {
    const c = getConsent();
    if (!c) setShow(true);
    else { setAnalytics(c.analytics); setMarketing(c.marketing); }
    const open = () => { setPrefs(true); };
    window.addEventListener("prl:open-consent", open);
    const onStorage = (e: StorageEvent) => e.key === CONSENT_KEY && setShow(!getConsent());
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("prl:open-consent", open); window.removeEventListener("storage", onStorage); };
  }, []);
  const save = (a: boolean, m: boolean) => { setConsent({ analytics: a, marketing: m }); setAnalytics(a); setMarketing(m); setShow(false); setPrefs(false); };
  return (
    <>
      {show && !prefs && (
        <div className="fixed inset-x-3 bottom-[calc(var(--tabbar-h)+12px)] z-50 max-w-[460px] border border-line-strong bg-paper p-5 shadow-[0_10px_30px_-18px_rgba(12,27,54,0.5)] anim-rise sm:left-6 sm:bottom-[calc(var(--tabbar-h)+24px)]" role="region" aria-label="Preferencias de cookies">
          <p className="text-[14px] leading-relaxed text-ink-soft">
            Usamos cookies esenciales para que el sitio funcione y, si nos autorizás, cookies de medición para entender cómo se usa. <Link href="/privacidad#cookies" className="link-text">Más información</Link>
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => save(true, true)}>Aceptar</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => save(false, false)}>Solo esenciales</button>
            <button type="button" className="btn btn-sm px-2 underline underline-offset-4" onClick={() => setPrefs(true)}>Configurar</button>
          </div>
        </div>
      )}
      <Drawer open={prefs} onClose={() => setPrefs(false)} side="center" title="Preferencias de cookies" labelledBy="cookies-titulo"
        footer={<div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn btn-secondary btn-sm" onClick={() => save(false, false)}>Rechazar opcionales</button><button type="button" className="btn btn-primary btn-sm" onClick={() => save(analytics, marketing)}>Guardar preferencias</button></div>}>
        <div className="space-y-5 px-5 py-5 text-[14px] sm:px-6">
          <label className="flex gap-3"><input type="checkbox" className="check" checked disabled /><span><strong className="block font-semibold">Esenciales</strong>Sesión, bolsa de compras, seguridad y preferencias. Siempre activas.</span></label>
          <label className="flex gap-3"><input type="checkbox" className="check" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} /><span><strong className="block font-semibold">Medición</strong>Estadísticas de uso para mejorar el sitio (por ejemplo, Google Analytics 4).</span></label>
          <label className="flex gap-3"><input type="checkbox" className="check" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /><span><strong className="block font-semibold">Marketing</strong>Medición de campañas y publicidad personalizada (por ejemplo, Meta Pixel).</span></label>
          <p className="tiny text-muted">{thirdPartyConfigured ? "Los servicios de medición y marketing se cargan solo si los autorizás." : "En el prototipo no se carga ningún servicio de terceros."} Ver <Link href="/privacidad#cookies" className="link-text">política de privacidad</Link> (borrador).</p>
        </div>
      </Drawer>
    </>
  );
}

/** Activa los revelados (`.reveal` y `[data-reveal]`) al entrar en pantalla, incluido el contenido agregado después. */
export function RevealObserver() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) {
      document.documentElement.classList.remove("js");
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.02 });
    let raf = 0;
    const seen = new WeakSet<Element>();
    const scan = () => {
      raf = 0;
      document.querySelectorAll<HTMLElement>(".reveal:not(.is-visible), [data-reveal]:not(.is-visible)").forEach((e) => { if (!seen.has(e)) { seen.add(e); io.observe(e); } });
    };
    scan();
    const mo = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(scan); });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); };
  }, []);
  return null;
}

export function CookieSettingsLink({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("prl:open-consent"))}>Preferencias de cookies</button>;
}
