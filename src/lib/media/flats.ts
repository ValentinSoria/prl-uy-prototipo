/**
 * Generador de ilustraciones técnicas ("flats") de prendas en SVG.
 *
 * Por qué existe: el prototipo no cuenta con fotografía oficial de producto.
 * En lugar de usar fotos que no coinciden con lo que se vende (o imágenes
 * generadas que simulen productos auténticos), cada variante de color se
 * representa con un dibujo técnico neutro, sin logotipos, en el color exacto.
 * Se reemplazan por fotografía oficial desde el administrador.
 */

export const GARMENTS = [
  "polo", "polo-ls", "shirt", "shirt-bd", "tee", "sweater", "sweater-cable", "quarter-zip", "hoodie",
  "cardigan", "jacket", "vest", "polo-dress", "shirt-dress", "chino", "shorts", "swim", "skirt",
  "cap", "belt", "belt-braided", "tote", "wallet", "socks",
] as const;
export type Garment = (typeof GARMENTS)[number];
export const VIEWS = ["front", "back", "detail"] as const;
export type FlatView = (typeof VIEWS)[number];
export const PATTERNS = ["solid", "stripe", "heather"] as const;

export interface FlatSpec {
  garment: Garment;
  view: FlatView;
  hex: string; // sin "#"
  hex2?: string | null;
  pattern?: string | null;
  title?: string;
}

type Pt = [number, number];
interface Seg { to: Pt; c?: [Pt, Pt]; }

const BG = "#f0ebe1"; // = --color-cream

// ── Color ────────────────────────────────────────────────────
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbToHex([r, g, b]: [number, number, number]) {
  return "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
/** amt > 0 aclara, amt < 0 oscurece */
export function shade(hex: string, amt: number) {
  const rgb = hexToRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  return rgbToHex(rgb.map((c) => c + (t - c) * p) as [number, number, number]);
}
function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// ── Geometría simétrica ──────────────────────────────────────
const m = (p: Pt): Pt => [800 - p[0], p[1]];
const f = (p: Pt) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;

/**
 * Construye una silueta simétrica a partir de la mitad izquierda:
 * desde el cuello (start) hasta la esquina del ruedo izquierda.
 */
function symPath(start: Pt, segs: Seg[], hem: { ctrlY: number; curve?: "straight" | "shirttail" }, neckCtrlY: number) {
  const pts: Pt[] = [start, ...segs.map((s) => s.to)];
  let d = `M ${f(start)}`;
  segs.forEach((s) => { d += s.c ? ` C ${f(s.c[0])}, ${f(s.c[1])}, ${f(s.to)}` : ` L ${f(s.to)}`; });
  const last = pts[pts.length - 1];
  if (hem.curve === "shirttail") {
    d += ` C ${f([last[0] + 30, hem.ctrlY + 40])}, ${f([800 - last[0] - 30, hem.ctrlY + 40])}, ${f(m(last))}`;
  } else {
    d += ` Q ${f([400, hem.ctrlY])}, ${f(m(last))}`;
  }
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    const to = m(pts[i]);
    d += s.c ? ` C ${f(m(s.c[1]))}, ${f(m(s.c[0]))}, ${f(to)}` : ` L ${f(to)}`;
  }
  d += ` Q ${f([400, neckCtrlY])}, ${f(start)} Z`;
  return d;
}

// ── Plantillas de silueta ────────────────────────────────────
interface TopOpts { sleeve: "short" | "long" | "none"; hemY: number; dress?: boolean; boxy?: boolean; tee?: boolean; }

function topSegs(o: TopOpts): Seg[] {
  const shoulder: Seg = { to: [214, 232], c: [[296, 202], [250, 214]] };
  const segs: Seg[] = [shoulder];
  if (o.sleeve === "short") {
    segs.push({ to: [o.tee ? 120 : 100, o.tee ? 382 : 404], c: [[176, 284], [138, 344]] });
    segs.push({ to: [o.tee ? 196 : 184, o.tee ? 426 : 452] });
    segs.push({ to: [208, 388], c: [[194, 434], [200, 408]] });
  } else if (o.sleeve === "long") {
    segs.push({ to: [86, 762], c: [[160, 360], [104, 560]] });
    segs.push({ to: [162, 778] });
    segs.push({ to: [214, 402], c: [[176, 620], [196, 470]] });
  } else {
    // sin mangas (chaleco): sisa
    segs[0] = { to: [250, 222], c: [[310, 204], [276, 212]] };
    segs.push({ to: [214, 420], c: [[228, 300], [238, 384]] });
  }
  if (o.dress) {
    segs.push({ to: [232, 572], c: [[212, 470], [236, 530]] });
    segs.push({ to: [168, o.hemY], c: [[220, 690], [184, 840]] });
  } else {
    segs.push({ to: [206, o.hemY], c: [[214, 520], [208, 680]] });
  }
  return segs;
}

function topPath(o: TopOpts, view: FlatView, hemCurve: "straight" | "shirttail" = "straight", neckDip?: number) {
  const dip = neckDip ?? (view === "back" ? 206 : 252);
  return symPath([344, 196], topSegs(o), { ctrlY: o.hemY + (view === "back" ? 18 : 10), curve: hemCurve }, dip);
}

function trouserPath(hemY: number, wide = false, short = false) {
  const outHem = short ? 236 : wide ? 240 : 282;
  const inHem = short ? 384 : wide ? 384 : 388;
  const hipY = short ? 400 : 470;
  const crotchY = short ? 396 : 452;
  return `M 268 186 L 532 186 C 542 300, 548 ${hipY - 90}, 544 ${hipY} L ${800 - outHem} ${hemY} L ${800 - inHem} ${hemY} L 401 ${crotchY} L 399 ${crotchY} L ${inHem} ${hemY} L ${outHem} ${hemY} L 256 ${hipY} C 252 ${hipY - 90}, 258 300, 268 186 Z`;
}

// ── Texturas ─────────────────────────────────────────────────
function patternDefs(base: string, hex2: string | null, pattern: string, texture: string) {
  const dark = shade(base, -0.45);
  const light = shade(base, 0.5);
  let fill = "";
  if (pattern === "stripe" && hex2) {
    fill = `<pattern id="fill" width="15" height="15" patternUnits="userSpaceOnUse"><rect width="15" height="15" fill="${base}"/><rect x="0" width="4.5" height="15" fill="${hex2}"/></pattern>`;
  } else if (pattern === "heather") {
    let dots = "";
    let seed = 7;
    const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 70; i++) {
      const x = (rnd() * 40).toFixed(1), y = (rnd() * 40).toFixed(1);
      dots += `<rect x="${x}" y="${y}" width="2.4" height="1.1" fill="${rnd() > 0.5 ? shade(base, 0.28) : shade(base, -0.2)}" opacity="0.7"/>`;
    }
    fill = `<pattern id="fill" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="${base}"/>${dots}</pattern>`;
  }
  const tex: Record<string, string> = {
    pique: `<pattern id="tex" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.15" fill="${dark}" opacity="0.28"/><circle cx="5.5" cy="5.5" r="1.15" fill="${dark}" opacity="0.22"/></pattern>`,
    oxford: `<pattern id="tex" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0.5H4M0.5 0V4" stroke="${dark}" stroke-width="0.6" opacity="0.18"/></pattern>`,
    linen: `<pattern id="tex" width="64" height="12" patternUnits="userSpaceOnUse"><path d="M0 2.5H40M46 2.5H64M0 6.5H18M24 6.5H64M0 10.5H52M58 10.5H64" stroke="${dark}" stroke-width="0.8" opacity="0.2"/><path d="M8 4.5H30M38 8.5H60" stroke="${light}" stroke-width="0.8" opacity="0.35"/></pattern>`,
    jersey: `<pattern id="tex" width="4" height="8" patternUnits="userSpaceOnUse"><path d="M1 0V8" stroke="${dark}" stroke-width="0.6" opacity="0.12"/></pattern>`,
    twill: `<pattern id="tex" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 1H6" stroke="${dark}" stroke-width="0.9" opacity="0.16"/></pattern>`,
    canvas: `<pattern id="tex" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 0.5H3M0.5 0V3" stroke="${dark}" stroke-width="0.5" opacity="0.2"/></pattern>`,
    knit: `<pattern id="tex" width="6" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 L3 4 L6 0 M0 4 L3 8 L6 4" fill="none" stroke="${dark}" stroke-width="0.7" opacity="0.18"/></pattern>`,
    cable: `<pattern id="tex" width="78" height="76" patternUnits="userSpaceOnUse" x="12">
      <path d="M0 0V76M78 0V76" stroke="${dark}" stroke-width="2" opacity="0.2"/>
      <path d="M8 0V76M70 0V76" stroke="${dark}" stroke-width="1.2" opacity="0.18"/>
      <path d="M24 0 C24 22, 54 16, 54 38 C54 60, 24 54, 24 76" fill="none" stroke="${dark}" stroke-width="7" opacity="0.2"/>
      <path d="M54 0 C54 22, 24 16, 24 38 C24 60, 54 54, 54 76" fill="none" stroke="${dark}" stroke-width="7" opacity="0.2"/>
      <path d="M22 0 C22 22, 52 16, 52 38" fill="none" stroke="${light}" stroke-width="2.2" opacity="0.38"/>
      <path d="M52 38 C52 60, 22 54, 22 76" fill="none" stroke="${light}" stroke-width="2.2" opacity="0.38"/>
      <path d="M14 0V76M64 0V76" stroke="${dark}" stroke-width="0.8" stroke-dasharray="2 4" opacity="0.25"/></pattern>`,
    nylon: `<pattern id="tex" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 9.5H10" stroke="${light}" stroke-width="0.6" opacity="0.2"/></pattern>`,
    braid: `<pattern id="tex" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 0 L7 7 L0 14 M7 0 L14 7 L7 14" fill="none" stroke="${dark}" stroke-width="1.6" opacity="0.35"/><path d="M1 2 L6 7 M8 2 L13 7" stroke="${light}" stroke-width="1" opacity="0.4"/></pattern>`,
    leather: `<pattern id="tex" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="0.7" fill="${dark}" opacity="0.15"/><circle cx="7" cy="8" r="0.6" fill="${light}" opacity="0.12"/></pattern>`,
    none: `<pattern id="tex" width="4" height="4" patternUnits="userSpaceOnUse"></pattern>`,
  };
  const rib = `<pattern id="rib" width="5" height="10" patternUnits="userSpaceOnUse"><path d="M1.5 0V10" stroke="${dark}" stroke-width="1.4" opacity="0.28"/><path d="M3.5 0V10" stroke="${light}" stroke-width="0.8" opacity="0.3"/></pattern>`;
  const ribH = `<pattern id="ribh" width="10" height="5" patternUnits="userSpaceOnUse"><path d="M0 1.5H10" stroke="${dark}" stroke-width="1.4" opacity="0.28"/></pattern>`;
  const light2 = `<linearGradient id="light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.2"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.14"/></linearGradient>
  <linearGradient id="sides" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity="0.12"/><stop offset="0.16" stop-color="#000" stop-opacity="0"/><stop offset="0.84" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.12"/></linearGradient>`;
  return { defs: fill + (tex[texture] ?? tex.none) + rib + ribH + light2, fillRef: fill ? "url(#fill)" : base };
}

// ── Piezas comunes ───────────────────────────────────────────
interface Ctx { base: string; fill: string; line: string; inner: string; btn: string; btnLine: string; stitch: string; metal: string }

function garmentLayer(path: string, c: Ctx, opts: { tex?: boolean; ribBands?: string[] } = {}) {
  return `<path d="${path}" fill="${c.fill}"/>` +
    (opts.tex !== false ? `<path d="${path}" fill="url(#tex)"/>` : "") +
    `<path d="${path}" fill="url(#sides)"/><path d="${path}" fill="url(#light)"/>` +
    (opts.ribBands ?? []).join("") +
    `<path d="${path}" fill="none" stroke="${c.line}" stroke-width="2" stroke-linejoin="round"/>`;
}
function shadowOf(path: string) {
  return `<g opacity="1"><path d="${path}" transform="translate(4 16)" fill="#3a2f22" opacity="0.07"/><path d="${path}" transform="translate(2 7)" fill="#3a2f22" opacity="0.06"/></g>`;
}
function band(d: string, c: Ctx, horizontal = false) {
  return `<path d="${d}" fill="${c.fill}"/><path d="${d}" fill="url(#${horizontal ? "ribh" : "rib"})"/><path d="${d}" fill="none" stroke="${c.line}" stroke-width="1.6"/>`;
}
const button = (x: number, y: number, c: Ctx, r = 6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.btn}" stroke="${c.btnLine}" stroke-width="1.2"/><circle cx="${x - 1.8}" cy="${y}" r="0.9" fill="${c.btnLine}"/><circle cx="${x + 1.8}" cy="${y}" r="0.9" fill="${c.btnLine}"/>`;
const stitchLine = (d: string, c: Ctx) => `<path d="${d}" fill="none" stroke="${c.stitch}" stroke-width="1.1" stroke-dasharray="4 3"/>`;
const fold = (d: string, c: Ctx, w = 8) => `<path d="${d}" fill="none" stroke="#000" stroke-opacity="0.06" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" transform="translate(4 0)" fill="none" stroke="#fff" stroke-opacity="0.08" stroke-width="${w / 2}" stroke-linecap="round"/>`;

function backNeckInside(c: Ctx, dipY = 240) {
  return `<path d="M 344 196 C 368 182, 432 182, 456 196 Q 400 ${dipY} 344 196 Z" fill="${c.inner}"/>`;
}
function poloCollar(c: Ctx, view: FlatView) {
  if (view === "back") {
    return band("M 344 196 C 370 176, 430 176, 456 196 L 452 222 C 430 206, 370 206, 348 222 Z", c, true);
  }
  const wingL = "M 345 192 C 330 204, 314 222, 306 238 L 370 306 C 378 284, 390 264, 401 252 C 384 232, 364 212, 345 192 Z";
  const wingR = wingL.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_s, x, y) => `${800 - Number(x)} ${y}`);
  return backNeckInside(c, 250) +
    band("M 344 196 C 370 180, 430 180, 456 196 L 452 204 C 430 192, 370 192, 348 204 Z", c, true) +
    band(wingL, c) + band(wingR, c);
}
function shirtCollar(c: Ctx, view: FlatView, buttonDown: boolean) {
  if (view === "back") {
    return `<path d="M 342 198 C 370 172, 430 172, 458 198 L 456 228 C 430 210, 370 210, 344 228 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` +
      stitchLine("M 348 222 C 372 206, 428 206, 452 222", c);
  }
  const wingL = "M 343 190 C 328 204, 310 226, 298 250 L 368 322 C 378 296, 390 272, 401 258 C 384 236, 362 212, 343 190 Z";
  const wingR = wingL.replace(/(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g, (_s, x, y) => `${800 - Number(x)} ${y}`);
  return backNeckInside(c, 252) +
    `<path d="M 342 196 C 370 176, 430 176, 458 196 L 454 206 C 430 192, 370 192, 346 206 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>` +
    `<path d="${wingL}" fill="${c.fill}"/><path d="${wingL}" fill="url(#light)"/><path d="${wingL}" fill="none" stroke="${c.line}" stroke-width="1.8"/>` +
    `<path d="${wingR}" fill="${c.fill}"/><path d="${wingR}" fill="url(#light)"/><path d="${wingR}" fill="none" stroke="${c.line}" stroke-width="1.8"/>` +
    stitchLine("M 306 250 L 366 312", c) + stitchLine("M 494 250 L 434 312", c) +
    (buttonDown ? button(356, 300, c, 4.5) + button(444, 300, c, 4.5) : "");
}
function crewNeck(c: Ctx, view: FlatView, depth = 250) {
  if (view === "back") return band("M 344 196 C 370 184, 430 184, 456 196 L 452 212 C 430 202, 370 202, 348 212 Z", c, true);
  return backNeckInside(c, depth) + `<path d="M 344 196 Q 400 ${depth + 4} 456 196" fill="none" stroke="${c.line}" stroke-width="18" stroke-linecap="round" opacity="1"/>` +
    `<path d="M 344 196 Q 400 ${depth + 4} 456 196" fill="none" stroke="${c.fill}" stroke-width="15" stroke-linecap="round"/>` +
    `<path d="M 344 196 Q 400 ${depth + 4} 456 196" fill="none" stroke="url(#rib)" stroke-width="15"/>`;
}
function sleeveCuffs(c: Ctx, type: "rib" | "shirt", long: boolean) {
  if (!long) return "";
  if (type === "rib") {
    return band("M 96 719 L 172 735 L 162 778 L 86 762 Z", c) + band("M 704 719 L 628 735 L 638 778 L 714 762 Z", c);
  }
  return `<path d="M 98 708 L 174 724 L 162 778 L 86 762 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` + button(130, 746, c, 4.5) +
    `<path d="M 702 708 L 626 724 L 638 778 L 714 762 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` + button(670, 746, c, 4.5);
}
function hemRib(c: Ctx, y: number, h = 44) {
  return band(`M 207 ${y - h} Q 400 ${y - h + 10} 593 ${y - h} L 594 ${y} Q 400 ${y + 10} 206 ${y} Z`, c, false);
}

// ── Prendas ──────────────────────────────────────────────────
function drawTop(g: Garment, view: FlatView, c: Ctx): { body: string; path: string; under?: string } {
  const isPolo = g === "polo" || g === "polo-ls" || g === "polo-dress";
  const isShirt = g === "shirt" || g === "shirt-bd" || g === "shirt-dress";
  const long = ["polo-ls", "shirt", "shirt-bd", "sweater", "sweater-cable", "quarter-zip", "hoodie", "cardigan", "jacket", "shirt-dress"].includes(g);
  const dress = g === "polo-dress" || g === "shirt-dress";
  const sleeve = g === "vest" ? "none" : long ? "long" : "short";
  const hemY = dress ? 920 : g === "jacket" ? 700 : g === "vest" ? 730 : isShirt ? 770 : g === "tee" ? 740 : 756;
  const path = topPath({ sleeve, hemY, dress, tee: g === "tee", boxy: g === "jacket" || g === "vest" }, view, isShirt && !dress ? "shirttail" : "straight",
    g === "cardigan" && view === "front" ? 420 : undefined);
  let parts = "";
  let under = "";

  // Pliegues sutiles
  parts += fold(`M 330 ${hemY - 120} C 340 ${hemY - 240}, 330 ${hemY - 330}, 318 ${hemY - 380}`, c, 10);
  parts += fold(`M 470 ${hemY - 90} C 462 ${hemY - 200}, 476 ${hemY - 300}, 486 ${hemY - 360}`, c, 10);

  if (isPolo) {
    if (view === "front") {
      parts += `<rect x="384" y="250" width="32" height="${g === "polo-dress" ? 190 : 150}" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` +
        stitchLine(`M 388 256 V ${g === "polo-dress" ? 436 : 396} H 412 V 256`, c) +
        button(400, 292, c) + button(400, 348, c) + (g === "polo-dress" ? button(400, 404, c) : "");
    }
    parts += poloCollar(c, view);
    if (!long && sleeve === "short") {
      parts += band("M 100 404 L 184 452 L 192 436 L 108 388 Z", c) + band("M 700 404 L 616 452 L 608 436 L 692 388 Z", c);
    }
    if (g === "polo-ls") parts += sleeveCuffs(c, "rib", true);
    if (!dress) parts += stitchLine(`M 210 ${hemY - 14} Q 400 ${hemY - 4} 590 ${hemY - 14}`, c);
  } else if (isShirt) {
    if (view === "front") {
      parts += `<rect x="386" y="256" width="28" height="${hemY - 262}" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>`;
      for (let y = 300; y < hemY - 30; y += 86) parts += button(400, y, c, 5);
      parts += `<path d="M 452 330 H 524 V 410 L 488 420 L 452 410 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>` + stitchLine("M 456 336 H 520", c);
    } else {
      parts += stitchLine("M 212 300 Q 400 316 588 300", c) + `<path d="M 212 300 Q 400 316 588 300" fill="none" stroke="${c.line}" stroke-width="1.4"/>` +
        `<path d="M 392 310 L 386 420 M 408 310 L 414 420" stroke="${c.line}" stroke-width="1.2" opacity="0.6"/>`;
    }
    parts += shirtCollar(c, view, g === "shirt-bd");
    parts += sleeveCuffs(c, "shirt", true);
    if (g === "shirt-dress") {
      parts += `<path d="M 232 556 Q 400 566 568 556 L 570 586 Q 400 596 230 586 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>`;
      if (view === "front") parts += `<rect x="388" y="552" width="24" height="38" fill="none" stroke="${c.metal}" stroke-width="3"/><path d="M 410 600 C 414 640, 404 690, 398 720 M 418 600 C 428 650, 426 690, 432 716" stroke="${c.line}" stroke-width="10" fill="none" opacity="0.9"/>`;
    }
  } else if (g === "tee") {
    parts += crewNeck(c, view, 244);
    parts += stitchLine("M 128 368 L 202 410", c) + stitchLine("M 672 368 L 598 410", c);
    parts += stitchLine(`M 210 ${hemY - 16} Q 400 ${hemY - 6} 590 ${hemY - 16}`, c);
  } else if (g === "sweater" || g === "sweater-cable") {
    parts += crewNeck(c, view, 246);
    parts += hemRib(c, hemY + 8, 46) + sleeveCuffs(c, "rib", true);
  } else if (g === "quarter-zip") {
    parts += hemRib(c, hemY + 8, 46) + sleeveCuffs(c, "rib", true);
    parts += `<path d="M 340 204 L 342 150 C 372 138, 428 138, 458 150 L 460 204 C 430 196, 370 196, 340 204 Z" fill="${c.fill}"/><path d="M 340 204 L 342 150 C 372 138, 428 138, 458 150 L 460 204" fill="url(#rib)"/><path d="M 340 204 L 342 150 C 372 138, 428 138, 458 150 L 460 204" fill="none" stroke="${c.line}" stroke-width="1.6"/>`;
    if (view === "front") parts += `<path d="M 400 146 V 430" stroke="${c.metal}" stroke-width="5"/><path d="M 400 146 V 430" stroke="${shade(c.metal, -0.3)}" stroke-width="5" stroke-dasharray="1.5 2"/><rect x="394" y="168" width="12" height="26" rx="2" fill="${c.metal}" stroke="${shade(c.metal, -0.35)}"/>`;
  } else if (g === "hoodie") {
    if (view === "front") {
      under = `<path d="M 316 224 C 288 124, 330 66, 400 62 C 470 66, 512 124, 484 224 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.8"/><path d="M 316 224 C 288 124, 330 66, 400 62 C 470 66, 512 124, 484 224 Z" fill="url(#light)"/><path d="M 350 218 C 338 150, 362 104, 400 100 C 438 104, 462 150, 450 218 Z" fill="${c.inner}" stroke="${c.line}" stroke-width="1.4"/>`;
      parts += `<path d="M 336 214 C 340 260, 380 300, 400 312 C 420 300, 460 260, 464 214" fill="${c.fill}" stroke="${c.line}" stroke-width="1.8"/>`;
    } else {
      parts += `<path d="M 330 230 C 292 130, 334 60, 400 56 C 466 60, 508 130, 470 230 C 440 250, 360 250, 330 230 Z" fill="${c.fill}"/><path d="M 330 230 C 292 130, 334 60, 400 56 C 466 60, 508 130, 470 230 C 440 250, 360 250, 330 230 Z" fill="url(#light)"/><path d="M 330 230 C 292 130, 334 60, 400 56 C 466 60, 508 130, 470 230 C 440 250, 360 250, 330 230 Z" fill="none" stroke="${c.line}" stroke-width="1.8"/><path d="M 400 60 V 238" stroke="${c.line}" stroke-width="1.2" opacity="0.6"/>`;
    }
    if (view === "front") {
      parts += `<path d="M 386 282 C 384 320, 380 350, 378 372 M 414 282 C 416 320, 420 350, 422 372" stroke="${shade(c.base, luminance(c.base) > 0.4 ? -0.35 : 0.55)}" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
        `<path d="M 276 560 L 524 560 L 550 712 L 250 712 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/><path d="M 276 560 C 284 610, 270 660, 250 712 M 524 560 C 516 610, 530 660, 550 712" fill="none" stroke="${c.line}" stroke-width="1.4"/>`;
    }
    parts += hemRib(c, hemY + 8, 44) + sleeveCuffs(c, "rib", true);
  } else if (g === "cardigan") {
    parts += hemRib(c, hemY + 8, 44) + sleeveCuffs(c, "rib", true);
    if (view === "front") {
      parts += `<path d="M 344 196 L 392 420 L 392 ${hemY + 8} M 456 196 L 408 420 L 408 ${hemY + 8}" stroke="${c.line}" stroke-width="22" fill="none"/>` +
        `<path d="M 344 196 L 392 420 L 392 ${hemY + 8} M 456 196 L 408 420 L 408 ${hemY + 8}" stroke="${c.fill}" stroke-width="19" fill="none"/>` +
        `<path d="M 344 196 L 392 420 L 392 ${hemY + 8} M 456 196 L 408 420 L 408 ${hemY + 8}" stroke="url(#rib)" stroke-width="19" fill="none"/>`;
      for (let y = 450; y < hemY; y += 82) parts += button(400, y, c, 6);
    } else parts += crewNeck(c, view);
  } else if (g === "jacket") {
    parts += hemRib(c, hemY + 8, 40) + sleeveCuffs(c, "rib", true);
    parts += `<path d="M 338 206 L 340 156 C 372 144, 428 144, 460 156 L 462 206 C 430 198, 370 198, 338 206 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>`;
    if (view === "front") parts += `<path d="M 400 150 V ${hemY + 6}" stroke="${c.metal}" stroke-width="5"/><path d="M 400 150 V ${hemY + 6}" stroke="${shade(c.metal, -0.3)}" stroke-width="5" stroke-dasharray="1.5 2"/>` +
      `<path d="M 262 500 L 284 600 M 538 500 L 516 600" stroke="${c.line}" stroke-width="3"/>` + stitchLine("M 256 500 L 278 604", c) + stitchLine("M 544 500 L 522 604", c);
  } else if (g === "vest") {
    for (let y = 300; y < hemY - 20; y += 64) parts += `<path d="M 216 ${y} Q 400 ${y + 10} 584 ${y}" stroke="${c.line}" stroke-width="1.4" fill="none" opacity="0.7"/>` + stitchLine(`M 216 ${y + 3} Q 400 ${y + 13} 584 ${y + 3}`, c);
    parts += `<path d="M 340 206 L 342 156 C 372 144, 428 144, 458 156 L 460 206 C 430 198, 370 198, 340 206 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>`;
    if (view === "front") parts += `<path d="M 400 150 V ${hemY + 8}" stroke="${c.metal}" stroke-width="5"/><path d="M 400 150 V ${hemY + 8}" stroke="${shade(c.metal, -0.3)}" stroke-width="5" stroke-dasharray="1.5 2"/>`;
  }
  return { body: parts, path, under };
}

function drawBottom(g: Garment, view: FlatView, c: Ctx): { body: string; path: string } {
  let parts = "";
  if (g === "skirt") {
    const path = "M 290 186 L 510 186 L 520 220 C 560 420, 600 700, 616 860 Q 400 884 184 860 C 200 700, 240 420, 280 220 Z";
    for (let i = 0; i <= 12; i++) {
      const xt = 292 + (i * 216) / 12, xb = 190 + (i * 420) / 12;
      parts += `<path d="M ${xt} 220 L ${xb} 868" stroke="${c.line}" stroke-width="1.3" opacity="0.6"/><path d="M ${xt + 6} 222 L ${xb + 12} 868" stroke="#fff" stroke-opacity="0.12" stroke-width="10"/>`;
    }
    parts += `<path d="M 290 160 L 510 160 L 512 220 L 288 220 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` + (view === "front" ? button(490, 190, c, 7) : "");
    return { body: parts, path };
  }
  const isShort = g === "shorts" || g === "swim";
  const hemY = g === "swim" ? 560 : isShort ? 600 : 920;
  const path = trouserPath(hemY, false, isShort);
  if (g === "swim") {
    parts += band("M 268 150 L 532 150 L 532 196 L 268 196 Z", c, false);
    if (view === "front") parts += `<path d="M 392 196 C 380 236, 366 262, 358 286 M 408 196 C 420 236, 436 260, 446 282" stroke="${shade(c.base, luminance(c.base) > 0.45 ? -0.4 : 0.6)}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    else parts += `<rect x="440" y="240" width="56" height="62" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>` + stitchLine("M 444 246 H 492", c);
    parts += stitchLine(`M 240 ${hemY - 14} L 382 ${hemY - 14} M 418 ${hemY - 14} L 560 ${hemY - 14}`, c);
    return { body: parts, path };
  }
  // chino / bermuda
  parts += `<path d="M 266 150 L 534 150 L 532 190 L 268 190 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>`;
  for (const x of [290, 346, 454, 510]) parts += `<rect x="${x - 5}" y="144" width="10" height="52" fill="${c.fill}" stroke="${c.line}" stroke-width="1.2"/>`;
  if (view === "front") {
    parts += button(400, 170, c, 6.5) +
      `<path d="M 400 190 V 372" stroke="${c.line}" stroke-width="1.4"/>` + stitchLine("M 418 194 V 352 Q 416 374 400 376", c) +
      `<path d="M 288 192 Q 306 250 262 296 M 512 192 Q 494 250 538 296" stroke="${c.line}" stroke-width="1.6" fill="none"/>`;
  } else {
    parts += `<path d="M 290 290 H 368 M 432 290 H 510" stroke="${c.line}" stroke-width="2.5"/>` + button(329, 278, c, 5) + button(471, 278, c, 5) +
      `<path d="M 268 190 L 400 226 L 532 190" stroke="${c.line}" stroke-width="1.2" fill="none" opacity="0.6"/>`;
  }
  if (!isShort) parts += fold("M 336 480 C 338 600, 342 760, 340 900", c, 6) + fold("M 464 480 C 462 600, 458 760, 460 900", c, 6);
  parts += stitchLine(`M ${isShort ? 240 : 286} ${hemY - 18} L ${isShort ? 382 : 386} ${hemY - 18} M ${isShort ? 418 : 414} ${hemY - 18} L ${isShort ? 560 : 514} ${hemY - 18}`, c);
  return { body: parts, path };
}

function drawAccessory(g: Garment, view: FlatView, c: Ctx): { body: string; path: string; plain?: boolean } {
  const leather = "#6a4126";
  if (g === "cap") {
    if (view === "back") {
      const path = "M 214 600 C 214 400, 310 300, 400 300 C 490 300, 586 400, 586 600 Z";
      const parts = `<path d="M 330 600 C 330 520, 360 470, 400 470 C 440 470, 470 520, 470 600 Z" fill="${c.inner}" stroke="${c.line}" stroke-width="1.6"/>` +
        `<path d="M 300 560 L 500 560 L 500 590 L 300 590 Z" fill="${leather}" stroke="${shade(leather, -0.4)}" stroke-width="1.4"/><rect x="380" y="552" width="30" height="46" fill="none" stroke="${c.metal}" stroke-width="4"/>` +
        `<path d="M 400 300 V 470" stroke="${c.line}" stroke-width="1.4"/>` + stitchLine("M 232 590 C 240 430, 320 330, 392 312", c) + stitchLine("M 568 590 C 560 430, 480 330, 408 312", c) + button(400, 302, c, 10);
      return { body: parts, path };
    }
    const path = "M 214 590 C 214 400, 310 300, 400 300 C 490 300, 586 400, 586 590 Z";
    const brim = "M 196 590 Q 400 548 604 590 C 600 650, 520 708, 400 712 C 280 708, 200 650, 196 590 Z";
    let parts = `<path d="M 400 300 V 560" stroke="${c.line}" stroke-width="1.6"/>` +
      `<path d="M 400 300 C 340 330, 300 420, 292 572 M 400 300 C 460 330, 500 420, 508 572" stroke="${c.line}" stroke-width="1.4" fill="none"/>` +
      stitchLine("M 392 304 V 560 M 408 304 V 560", c) + button(400, 302, c, 10) +
      `<circle cx="346" cy="400" r="5" fill="${c.inner}" stroke="${c.line}"/><circle cx="454" cy="400" r="5" fill="${c.inner}" stroke="${c.line}"/>`;
    parts += `${shadowOf(brim)}<path d="${brim}" fill="${c.fill}"/><path d="${brim}" fill="url(#tex)"/><path d="${brim}" fill="url(#light)"/><path d="${brim}" fill="none" stroke="${c.line}" stroke-width="2"/>`;
    for (let i = 1; i <= 6; i++) parts += stitchLine(`M ${206 + i * 6} ${596 + i * 3} Q 400 ${560 + i * 18} ${594 - i * 6} ${596 + i * 3}`, c);
    return { body: parts, path };
  }
  if (g === "belt" || g === "belt-braided") {
    const braided = g === "belt-braided";
    const strap = braided ? c.fill : view === "back" ? shade(c.base, 0.18) : c.fill;
    const path = "M 160 470 L 690 470 C 712 470, 724 486, 724 500 C 724 514, 712 530, 690 530 L 160 530 Z";
    let parts = `<path d="${path}" fill="${strap}"/>`;
    if (braided) parts += `<path d="${path}" fill="url(#tex)"/>` +
      `<path d="M 160 470 L 230 470 L 230 530 L 160 530 Z" fill="${leather}"/><path d="M 640 470 L 690 470 C 712 470, 724 486, 724 500 C 724 514, 712 530, 690 530 L 640 530 Z" fill="${leather}"/>`;
    else parts += `<path d="${path}" fill="url(#tex)"/>` + stitchLine("M 176 478 H 690 M 176 522 H 690", c);
    parts += `<path d="${path}" fill="url(#light)"/><path d="${path}" fill="none" stroke="${c.line}" stroke-width="1.8"/>`;
    if (!braided) for (const x of [560, 590, 620, 650]) parts += `<ellipse cx="${x}" cy="500" rx="4" ry="5" fill="${shade(c.base, -0.6)}"/>`;
    parts += `<rect x="98" y="452" width="80" height="96" rx="10" fill="none" stroke="${shade(c.metal, -0.35)}" stroke-width="12"/><rect x="98" y="452" width="80" height="96" rx="10" fill="none" stroke="${c.metal}" stroke-width="9"/><path d="M 104 500 H 190" stroke="${c.metal}" stroke-width="6" stroke-linecap="round"/>` +
      `<rect x="200" y="462" width="18" height="76" fill="${braided ? leather : strap}" stroke="${c.line}" stroke-width="1.4"/>`;
    return { body: parts, path };
  }
  if (g === "tote") {
    const path = "M 226 400 L 574 400 L 606 850 L 194 850 Z";
    let parts = `<path d="M 300 404 C 296 230, 504 230, 500 404" fill="none" stroke="${shade(leather, -0.2)}" stroke-width="24" transform="translate(0 -14)"/>` +
      `<path d="M 300 404 C 296 240, 504 240, 500 404" fill="none" stroke="${leather}" stroke-width="22"/>` + stitchLine("M 300 404 C 296 240, 504 240, 500 404", { ...c, stitch: shade(leather, 0.4) });
    parts += `<path d="M 226 400 L 574 400 L 576 440 L 224 440 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.4"/>` + stitchLine("M 230 432 H 570", c);
    if (view === "front") parts += `<path d="M 300 540 H 500 L 506 720 H 294 Z" fill="${c.fill}" stroke="${c.line}" stroke-width="1.6"/>` + stitchLine("M 304 552 H 496", c);
    parts += `<path d="M 200 790 L 600 790" stroke="${leather}" stroke-width="0"/>`;
    return { body: parts, path, plain: false };
  }
  if (g === "wallet") {
    if (view === "back") {
      const path = "M 150 380 H 650 V 640 H 150 Z";
      let parts = `<path d="M 400 380 V 640" stroke="${c.line}" stroke-width="2"/>`;
      for (const y of [430, 480, 530]) parts += `<path d="M 170 ${y} H 380 M 420 ${y} H 630" stroke="${c.line}" stroke-width="1.8"/>`;
      parts += stitchLine("M 160 390 H 640 V 630 H 160 Z", c);
      return { body: parts, path };
    }
    const path = "M 230 370 H 570 Q 584 370 584 384 V 616 Q 584 630 570 630 H 230 Q 216 630 216 616 V 384 Q 216 370 230 370 Z";
    return { body: stitchLine("M 230 384 H 570 V 616 H 230 Z", c) + `<path d="M 216 400 Q 200 500 216 600" stroke="${c.line}" fill="none" stroke-width="1.4"/>`, path };
  }
  // medias (pack de tres)
  const sock = "M 330 160 H 450 V 600 C 450 660, 470 700, 520 720 L 600 744 C 640 756, 650 820, 600 830 L 470 830 C 380 830, 330 760, 330 680 Z";
  const one = (tx: number, rot: number, tone: number) => {
    const col = shade(c.base, tone);
    return `<g transform="translate(${tx} 20) rotate(${rot} 400 500)">${shadowOf(sock)}<path d="${sock}" fill="${col}"/><path d="${sock}" fill="url(#tex)"/><path d="${sock}" fill="url(#light)"/>` +
      `<path d="M 330 160 H 450 V 250 H 330 Z" fill="${col}"/><path d="M 330 160 H 450 V 250 H 330 Z" fill="url(#rib)"/><path d="${sock}" fill="none" stroke="${c.line}" stroke-width="2"/><path d="M 330 250 H 450" stroke="${c.line}" stroke-width="1.4"/></g>`;
  };
  return { body: one(-120, -8, -0.06) + one(0, 0, 0) + one(120, 8, 0.06), path: "", plain: true };
}

const TEXTURE: Record<string, string> = {
  polo: "pique", "polo-ls": "pique", "polo-dress": "pique", shirt: "linen", "shirt-bd": "oxford", "shirt-dress": "oxford",
  tee: "jersey", sweater: "knit", "sweater-cable": "cable", "quarter-zip": "knit", hoodie: "jersey", cardigan: "knit",
  jacket: "twill", vest: "nylon", chino: "twill", shorts: "twill", swim: "nylon", skirt: "none",
  cap: "twill", belt: "leather", "belt-braided": "braid", tote: "canvas", wallet: "leather", socks: "knit",
};

const ART_SCALE: Record<string, [number, number, number]> = {
  shorts: [1.3, 400, 380], swim: [1.35, 400, 360], cap: [1.32, 400, 520], wallet: [1.4, 400, 500], belt: [1.12, 400, 500],
  "belt-braided": [1.12, 400, 500], socks: [0.94, 400, 520], tote: [1.06, 400, 520],
};

const DETAIL_FOCUS: Record<string, [number, number, number]> = {
  polo: [400, 290, 2.6], "polo-ls": [400, 290, 2.6], "polo-dress": [400, 300, 2.4], shirt: [400, 300, 2.3], "shirt-bd": [380, 300, 2.4],
  "shirt-dress": [400, 560, 2.2], tee: [400, 240, 2.6], sweater: [400, 300, 2.4], "sweater-cable": [420, 560, 2.4], "quarter-zip": [400, 220, 2.4],
  hoodie: [400, 280, 2.2], cardigan: [400, 480, 2.4], jacket: [400, 230, 2.2], vest: [400, 340, 2.2], chino: [400, 230, 2.4], shorts: [400, 230, 2.4],
  swim: [400, 210, 2.4], skirt: [460, 220, 2.2], cap: [400, 560, 2.0], belt: [170, 500, 2.8], "belt-braided": [400, 500, 3.0], tote: [400, 400, 2.2],
  wallet: [300, 400, 2.4], socks: [400, 300, 2.0],
};

/** `transparent`: sin el fondo crema, para componer looks tipo flat lay sobre otra superficie. */
export function renderFlat(spec: FlatSpec, opts: { transparent?: boolean } = {}): string {
  const base = "#" + spec.hex.toLowerCase();
  const hex2 = spec.hex2 ? "#" + spec.hex2.toLowerCase() : null;
  const pattern = spec.pattern ?? "solid";
  const lum = luminance(base);
  const texture = TEXTURE[spec.garment] ?? "none";
  const { defs, fillRef } = patternDefs(base, hex2, pattern, texture);
  const c: Ctx = {
    base,
    fill: fillRef,
    line: lum > 0.6 ? shade(base, -0.32) : lum > 0.25 ? shade(base, -0.42) : shade(base, -0.5),
    inner: shade(base, lum > 0.5 ? -0.12 : -0.28),
    btn: lum > 0.75 ? "#f4f1ea" : lum > 0.3 ? shade(base, 0.35) : shade(base, 0.12),
    btnLine: lum > 0.5 ? shade(base, -0.45) : shade(base, -0.55),
    stitch: lum > 0.5 ? shade(base, -0.28) : shade(base, 0.22),
    metal: "#b9b3a6",
  };

  const g = spec.garment;
  const isBottom = ["chino", "shorts", "swim", "skirt"].includes(g);
  const isAcc = ["cap", "belt", "belt-braided", "tote", "wallet", "socks"].includes(g);
  const v: FlatView = spec.view === "detail" ? "front" : spec.view;
  const drawn = isAcc ? drawAccessory(g, v, c) : isBottom ? drawBottom(g, v, c) : drawTop(g, v, c);

  let art: string;
  if ("plain" in drawn && drawn.plain) {
    art = drawn.body;
  } else {
    const under = "under" in drawn && drawn.under ? drawn.under : "";
    art = shadowOf(drawn.path) + under + garmentLayer(drawn.path, c) + drawn.body;
  }

  const sc = ART_SCALE[g];
  if (sc && spec.view !== "detail") art = `<g transform="translate(${sc[1]} ${sc[2]}) scale(${sc[0]}) translate(${-sc[1]} ${-sc[2]})">${art}</g>`;
  if (spec.view === "detail") {
    const [fx, fy, k] = DETAIL_FOCUS[g] ?? [400, 400, 2.2];
    art = `<g transform="translate(400 500) scale(${k}) translate(${-fx} ${-fy})">${art}</g>`;
  }
  const title = (spec.title ?? "Ilustración técnica de producto").replace(/[<>&"]/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" width="800" height="1000" role="img" aria-label="${title}"><title>${title}</title><defs>${defs}</defs>${opts.transparent ? "" : `<rect width="800" height="1000" fill="${BG}"/>`}${art}</svg>`;
}

export function flatUrl(garment: string, view: FlatView, hex: string, hex2?: string | null, pattern?: string | null) {
  const parts = [hex.replace("#", "").toLowerCase()];
  if (hex2) parts.push(hex2.replace("#", "").toLowerCase());
  if (pattern && pattern !== "solid") parts.push(pattern);
  return `/media/flat/${garment}/${view}/${parts.join("-")}.svg`;
}

export function parseFlatSpec(garment: string, view: string, spec: string): FlatSpec | null {
  if (!(GARMENTS as readonly string[]).includes(garment)) return null;
  if (!(VIEWS as readonly string[]).includes(view)) return null;
  const mm = /^([0-9a-f]{6})(?:-([0-9a-f]{6}))?(?:-(stripe|heather))?\.svg$/i.exec(spec);
  if (!mm) return null;
  return { garment: garment as Garment, view: view as FlatView, hex: mm[1], hex2: mm[2] ?? null, pattern: mm[3] ?? "solid" };
}
