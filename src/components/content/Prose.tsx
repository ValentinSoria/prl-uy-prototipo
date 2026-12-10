import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Renderizador de "markdown liviano" para las páginas editables desde el panel.
 * Soporta: ## / ### títulos (con ancla), párrafos, listas "- ", citas "> ",
 * **negrita**, *cursiva* y [enlaces](/ruta). No interpreta HTML: el contenido
 * se escapa siempre, así que un editor no puede inyectar scripts.
 */
export function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${keyBase}-${i++}`;
    if (m[1]) out.push(<strong key={k} className="font-semibold text-ink">{m[1]}</strong>);
    else if (m[2]) out.push(<em key={k}>{m[2]}</em>);
    else if (m[3]) {
      const href = m[4];
      const safe = href.startsWith("/") || href.startsWith("#") || /^https:\/\//.test(href) || href.startsWith("mailto:");
      out.push(safe ? (href.startsWith("/") || href.startsWith("#")
        ? <Link key={k} href={href} className="link-text text-ink">{m[3]}</Link>
        : <a key={k} href={href} className="link-text text-ink" rel="noopener noreferrer" target="_blank">{m[3]}</a>) : m[3]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Genera ids únicos aunque dos títulos tengan el mismo texto (pagos, pagos-2…). */
function slugger() {
  const used = new Map<string, number>();
  return (text: string) => {
    const base = slugify(text) || "seccion";
    const n = (used.get(base) ?? 0) + 1;
    used.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

export function headingsOf(body: string) {
  const slug = slugger();
  return body.replace(/\r/g, "").split("\n").filter((l) => /^#{2,3} /.test(l))
    .map((l) => ({ level: l.startsWith("### ") ? 3 : 2, text: l.replace(/^#{2,3} /, "").trim(), id: slug(l.replace(/^#{2,3} /, "").trim()) }))
    .filter((h) => h.level === 2);
}

export function Prose({ body }: { body: string }) {
  const lines = body.replace(/\r/g, "").split("\n");
  const slug = slugger();
  const blocks: ReactNode[] = [];
  let para: string[] = [], list: string[] = [], quote: string[] = [];
  const flush = () => {
    const k = `b${blocks.length}`;
    if (para.length) { blocks.push(<p key={k}>{inline(para.join(" "), k)}</p>); para = []; }
    if (list.length) { const items = list; blocks.push(<ul key={k + "l"}>{items.map((it, j) => <li key={j}>{inline(it, `${k}l${j}`)}</li>)}</ul>); list = []; }
    if (quote.length) { blocks.push(<blockquote key={k + "q"}>{inline(quote.join(" "), k + "q")}</blockquote>); quote = []; }
  };
  for (const raw of lines) {
    const l = raw.trimEnd();
    if (!l.trim()) { flush(); continue; }
    if (l.startsWith("### ")) { flush(); const t = l.slice(4).trim(); blocks.push(<h3 key={`h${blocks.length}`} id={slug(t)}>{inline(t, `h${blocks.length}`)}</h3>); continue; }
    if (l.startsWith("## ")) { flush(); const t = l.slice(3).trim(); blocks.push(<h2 key={`h${blocks.length}`} id={slug(t)}>{inline(t, `h${blocks.length}`)}</h2>); continue; }
    if (/^[-*] /.test(l)) { if (para.length || quote.length) { const keep = list; list = []; flush(); list = keep; } list.push(l.slice(2).trim()); continue; }
    if (l.startsWith("> ")) { if (para.length || list.length) flush(); quote.push(l.slice(2).trim()); continue; }
    if (list.length || quote.length) flush();
    para.push(l.trim());
  }
  flush();
  return <div className="prose-rl">{blocks}</div>;
}
