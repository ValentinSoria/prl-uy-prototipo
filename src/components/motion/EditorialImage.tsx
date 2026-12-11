import Image from "next/image";
import type { CSSProperties } from "react";
import { cx } from "@/lib/utils";

/**
 * Fotografía editorial: se descubre como una cortina al entrar en pantalla,
 * se mueve apenas con el scroll (parallax sin JS) y se acerca al pasar el cursor.
 */
export function EditorialImage({ src, alt, sizes, className, priority, position, parallax = "5%", reveal = "mask", zoom = true, delay = 0, quality }: {
  src: string; alt: string; sizes: string; className?: string; priority?: boolean; position?: string;
  /** Desplazamiento máximo del parallax; false lo desactiva */ parallax?: string | false;
  reveal?: "mask" | "mask-x" | false; zoom?: boolean; delay?: number; quality?: number;
}) {
  return (
    <div data-reveal={reveal || undefined} className={cx("relative overflow-hidden", !reveal && "bg-sand", className)} style={{ "--rv-delay": `${delay}ms` } as CSSProperties}>
      <div data-parallax={parallax ? "" : undefined} style={parallax ? ({ "--px": parallax } as CSSProperties) : undefined}
        className={cx("absolute inset-x-0 bg-sand", parallax ? "-inset-y-[8%]" : "inset-y-0", zoom && "img-zoom")}>
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} quality={quality} className="object-cover" style={position ? { objectPosition: position } : undefined} />
      </div>
    </div>
  );
}
