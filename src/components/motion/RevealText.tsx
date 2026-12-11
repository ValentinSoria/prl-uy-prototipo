import type { CSSProperties, ElementType, ReactNode } from "react";
import { cx } from "@/lib/utils";

/**
 * Titular que se revela palabra por palabra desde una máscara.
 * · `*palabra*` o la prop `accent` marcan el acento en itálica.
 * · " / " o "\n" fuerzan un salto de línea editorial.
 * Sin JS (o con movimiento reducido) el texto se ve completo y estático.
 */
export function RevealText({ as: Tag = "h2", text, accent, className, id, delay = 0, trigger = "self", style }: {
  as?: ElementType; text: string; accent?: string | string[]; className?: string; id?: string;
  /** Retraso inicial en ms */ delay?: number;
  /** "self": se revela al entrar en pantalla. "parent": lo controla un contenedor (hero). */
  trigger?: "self" | "parent"; style?: CSSProperties;
}) {
  return (
    <Tag id={id} className={className} data-reveal={trigger === "self" ? "lines" : undefined} style={{ ...style, "--rv-delay": `${delay}ms` } as CSSProperties}>
      <Words text={text} accent={accent} />
    </Tag>
  );
}

/** Palabras enmascaradas; `start` continúa la cascada cuando se combinan con otros elementos. */
export function Words({ text, accent, start = 0 }: { text: string; accent?: string | string[]; start?: number }) {
  const accents = new Set((Array.isArray(accent) ? accent : accent ? [accent] : []).map((a) => a.toLowerCase()));
  const lines = text.split(/\s\/\s|\n/);
  let i = start;
  const out: ReactNode[] = [];
  lines.forEach((line, li) => {
    // Segmentos alternados: los impares van entre asteriscos (itálica)
    const segs = line.split("*");
    const words: { w: string; em: boolean }[] = [];
    segs.forEach((seg, si) => seg.split(/\s+/).filter(Boolean).forEach((w) => words.push({ w, em: si % 2 === 1 || accents.has(w.toLowerCase().replace(/[.,;:¡!¿?]/g, "")) })));
    words.forEach(({ w, em }, wi) => {
      const n = i++;
      out.push(
        <span key={`${li}-${wi}`} className="rv-w">
          <span style={{ "--i": n } as CSSProperties}>{em ? <em>{w}</em> : w}</span>
        </span>,
      );
      if (wi < words.length - 1) out.push(" ");
    });
    if (li < lines.length - 1) out.push(<br key={`br-${li}`} />);
  });
  return <>{out}</>;
}

/** Cantidad de palabras (para encadenar cascadas). */
export const wordCount = (text: string) => text.replace(/\*/g, "").split(/\s+|\s\/\s/).filter((w) => w && w !== "/").length;

export function RevealBlock({ children, className, delay = 0, as: Tag = "div", kind = "fade" }: { children: ReactNode; className?: string; delay?: number; as?: ElementType; kind?: "fade" | "stagger" | "rule" }) {
  return <Tag data-reveal={kind} className={cx(className)} style={{ "--rv-delay": `${delay}ms` } as CSSProperties}>{children}</Tag>;
}
