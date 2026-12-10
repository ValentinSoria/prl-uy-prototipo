import "server-only";
import type { Database, Queryable } from "./client";
import { CATEGORIES, COLLECTIONS, COLORS, PRODUCTS, type ProductSeed } from "@/data/catalog";
import { DEFAULT_CONTENT, DEFAULT_SETTINGS } from "@/data/defaults";
import { PAGES } from "@/data/pages";
import { flatUrl } from "@/lib/media/flats";
import { normalizeText } from "@/lib/utils";
import { hashPassword, humanCode, randomToken } from "../security/crypto";
import { randomBytes } from "node:crypto";

export const STORE_ID = "punta-carretas";
export const WAREHOUSE_ID = "deposito";

const VIEW_LABEL = { front: "vista frontal", back: "vista posterior", detail: "detalle" } as const;

export function productCode(id: string) {
  return id.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 10);
}
export function makeSku(productId: string, colorCode: string, size: string) {
  const s = size === "Único" ? "U" : size.toUpperCase();
  return `PRL-${productCode(productId)}-${colorCode.slice(0, 4).toUpperCase()}-${s}`;
}
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function buildSearchText(p: { name: string; fit?: string | null; material?: string | null; categoryName: string; department: string; colors: string[]; garment: string; collections: string[] }) {
  const synonyms: Record<string, string> = {
    polo: "polo chomba remera polo pique", "polo-ls": "polo manga larga chomba", shirt: "camisa", "shirt-bd": "camisa oxford button down",
    tee: "remera t-shirt camiseta", sweater: "sweater buzo pullover tejido punto", "sweater-cable": "sweater trenzado tejido punto cable",
    "quarter-zip": "buzo medio cierre pullover", hoodie: "buzo canguro capucha", cardigan: "cardigan saco de punto", jacket: "campera",
    vest: "chaleco", "polo-dress": "vestido polo", "shirt-dress": "vestido camisero", chino: "pantalon chino", shorts: "bermuda short",
    swim: "short de bano malla traje de bano", skirt: "pollera falda", cap: "gorra cap", belt: "cinto cinturon", "belt-braided": "cinto trenzado cinturon",
    tote: "bolso cartera tote", wallet: "billetera", socks: "medias calcetines",
  };
  return normalizeText([p.name, p.fit, p.material, p.categoryName, p.department, synonyms[p.garment] ?? "", ...p.colors, ...p.collections].filter(Boolean).join(" "));
}

export function imagesFor(p: { garment: string; name: string; fit?: string | null }, colorName: string, hex: string, hex2: string | null, pattern: string) {
  return (["front", "back", "detail"] as const).map((view) => ({
    url: flatUrl(p.garment, view, hex, hex2, pattern),
    kind: view,
    alt: `${p.name}${p.fit ? ` ${p.fit}` : ""} en ${colorName}, ${VIEW_LABEL[view]} (ilustración de demostración)`,
  }));
}

/** Stock determinístico para demostrar todos los estados */
function stockFor(p: ProductSeed, colorCode: string, size: string) {
  const h = hash(`${p.id}|${colorCode}|${size}`);
  let store = h % 5; // 0-4
  let wh = (h >>> 4) % 13; // 0-12
  if (h % 19 === 0) { store = 0; wh = 0; }
  if (p.id === "h-polo-csf" && colorCode === "hunter" && size === "XXL") { store = 0; wh = 0; }
  if (p.id === "h-sweater-cable" && colorCode === "cream" && size === "S") { store = 0; wh = 0; }
  if (p.id === "w-shirt-dress" && colorCode === "navy") { store = 0; wh = 0; }
  if (p.id === "h-polo-csf" && colorCode === "navy" && size === "M") { store = 3; wh = 8; }
  if (p.id === "h-polo-csf" && colorCode === "white" && size === "L") { store = 0; wh = 1; }
  if (p.id === "a-gorra-sarga" && colorCode === "navy") { store = 6; wh = 20; }
  return { store, wh };
}

async function seedCatalog(t: Queryable) {
  for (const c of CATEGORIES) {
    await t.query("insert into categories (id, department, slug, name, description, sort) values ($1,$2,$3,$4,$5,$6)", [c.id, c.department, c.slug, c.name, c.description, c.sort]);
  }
  for (const c of COLLECTIONS) {
    await t.query("insert into collections (id, slug, name, eyebrow, description, image, sort, featured) values ($1,$2,$3,$4,$5,$6,$7,$8)", [c.id, c.slug, c.name, c.eyebrow, c.description, c.image, c.sort, c.featured]);
  }
  await t.query(`insert into locations (id, name, kind, address, city, department, hours, pickup_enabled, ship_from, prep_hours, sort, confirmed, notes) values
    ($1,'Polo Ralph Lauren · Boulevard Punta Carretas','store','José Ellauri 350, Local B-1, Boulevard Punta Carretas Shopping','Montevideo','Montevideo',$2,true,true,2,1,true,$3),
    ($4,'Depósito e-commerce (a definir)','warehouse',null,'Montevideo','Montevideo','[]',false,true,24,2,false,'Ubicación y operación a definir con la marca. Usado en la demo para mostrar stock centralizado.')`,
    [STORE_ID, JSON.stringify([
      { days: "Lunes a sábado", hours: "10:00 a 22:00", confirmed: true },
      { days: "Domingos y feriados", hours: "A confirmar (el shopping abre de 10:00 a 22:00)", confirmed: false },
    ]), "Dirección y local según ficha oficial de tiendas de Ralph Lauren. Horario de domingos a confirmar.", WAREHOUSE_ID]);

  const catName = new Map(CATEGORIES.map((c) => [c.id, c.name]));
  let sort = 0;
  for (const p of PRODUCTS) {
    sort++;
    const colorNames = p.colors.map((c) => COLORS[c].name);
    const search = buildSearchText({ name: p.name, fit: p.fit, material: p.material, categoryName: catName.get(p.category) ?? "", department: p.department, colors: colorNames, garment: p.garment, collections: p.collections.map((c) => COLLECTIONS.find((x) => x.id === c)?.name ?? "") });
    await t.query(
      `insert into products (id, slug, name, fit, description, department, category_id, collection_ids, garment, material, composition, care, details, fit_notes, price, compare_at_price, is_new, featured, is_icon, size_chart, related_ids, complete_look_ids, search_text, sort_order, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24, now() - ($25 || ' days')::interval)`,
      [p.id, p.slug, p.name, p.fit ?? null, p.description, p.department, p.category, p.collections, p.garment, p.material, p.composition, [...p.care], p.details, p.fitNotes ?? null, p.price, p.compareAt ?? null, !!p.isNew, !!p.featured, !!p.icon, p.chart, p.related ?? [], p.look ?? [], search, sort, String(p.isNew ? sort % 7 : 40 + sort)],
    );
    let ci = 0;
    for (const code of p.colors) {
      const col = COLORS[code];
      const colorId = `${p.id}--${code}`;
      const images = imagesFor(p, col.name, col.hex, col.hex2 ?? null, col.pattern ?? "solid");
      await t.query("insert into product_colors (id, product_id, code, name, hex, hex2, pattern, family, images, sort) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
        [colorId, p.id, code, col.name, col.hex, col.hex2 ?? null, col.pattern ?? "solid", col.family, JSON.stringify(images), ci++]);
      let si = 0;
      for (const size of p.sizes) {
        const sku = makeSku(p.id, code, size);
        await t.query("insert into variants (id, sku, product_id, color_id, size, size_sort) values ($1,$1,$2,$3,$4,$5)", [sku, p.id, colorId, size, si++]);
        const { store, wh } = stockFor(p, code, size);
        await t.query("insert into inventory (variant_id, location_id, on_hand, low_stock_threshold) values ($1,$2,$3,1),($1,$4,$5,3)", [sku, STORE_ID, store, WAREHOUSE_ID, wh]);
        await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, on_hand_after, reason, actor) values ($1,$2,$3,$3,'Carga inicial (demo)','seed'),($1,$4,$5,$5,'Carga inicial (demo)','seed')", [sku, STORE_ID, store, WAREHOUSE_ID, wh]);
      }
    }
  }
}

async function seedConfig(t: Queryable) {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await t.query("insert into settings (key, value, updated_by) values ($1,$2,'seed')", [key, JSON.stringify(value)]);
  }
  const content = { ...DEFAULT_CONTENT, featured: { ...DEFAULT_CONTENT.featured, productIds: PRODUCTS.filter((p) => p.isNew).map((p) => p.id).slice(0, 8) } };
  for (const [key, value] of Object.entries(content)) {
    await t.query("insert into content_blocks (key, value, updated_by) values ($1,$2,'seed')", [key, JSON.stringify(value)]);
  }
  for (const p of PAGES) {
    await t.query("insert into pages (slug, title, summary, body, requires_legal_review, updated_by) values ($1,$2,$3,$4,$5,'seed')", [p.slug, p.title, p.summary, p.body, p.legal]);
  }
  await t.query(`insert into promotions (code, description, kind, value, min_subtotal, active, ends_at) values
    ('BIENVENIDA10','10 % de descuento en tu primera compra (demo)','percent',10,0,true,null),
    ('ENVIOSINCOSTO','Envío sin costo en compras desde $ 5.000 (demo)','free_shipping',0,5000,true,null),
    ('INVIERNO2026','Promoción vencida (demo)','percent',20,0,true, now() - interval '30 days')`);
}

async function seedUsers(t: Queryable) {
  const envPw = process.env.ADMIN_SEED_PASSWORD;
  const password = envPw && envPw.length >= 10 ? envPw : randomBytes(9).toString("base64url");
  const email = (process.env.ADMIN_SEED_EMAIL || "admin@demo.local").toLowerCase();
  const hash = await hashPassword(password);
  await t.query("insert into admin_users (email, name, password_hash, role) values ($1,'Administración (demo)',$2,'owner'),('gerencia@demo.local','Gerencia comercial (demo)',$2,'manager'),('tienda@demo.local','Equipo de tienda (demo)',$2,'store')", [email, hash]);
  await t.query("insert into customers (email, password_hash, first_name, last_name, phone, marketing_opt_in) values ('cliente@demo.local',$1,'Cliente','Demo','099123456',false)", [hash]);
  if (!envPw) {
    // Se muestra UNA vez en la consola del servidor. No se guarda en texto plano.
    console.info(`\n[seed] Usuarios de demostración creados.\n  Administración: ${email}\n  Gerencia: gerencia@demo.local\n  Tienda: tienda@demo.local\n  Cliente: cliente@demo.local\n  Contraseña (todos): ${password}\n  Definí ADMIN_SEED_PASSWORD para fijarla.\n`);
  }
}

/** Pedidos de DEMOSTRACIÓN (is_demo = true) para que el panel no esté vacío. */
async function seedDemoOrders(t: Queryable) {
  const variants = await t.query<{ id: string; product_id: string; size: string; name: string; color_name: string; price: number; images: { url: string }[] }>(
    `select v.id, v.product_id, v.size, p.name, c.name as color_name, p.price, c.images
     from variants v join products p on p.id = v.product_id join product_colors c on c.id = v.color_id
     join inventory i on i.variant_id = v.id and i.location_id = $1 where i.on_hand > 0 order by v.id`, [WAREHOUSE_ID]);
  const plan: { status: string; fulfillment: "shipping" | "pickup"; daysAgo: number; method: string }[] = [
    { status: "delivered", fulfillment: "shipping", daysAgo: 20, method: "visa" },
    { status: "picked_up", fulfillment: "pickup", daysAgo: 18, method: "oca" },
    { status: "delivered", fulfillment: "shipping", daysAgo: 15, method: "mercadopago" },
    { status: "delivered", fulfillment: "shipping", daysAgo: 12, method: "mastercard" },
    { status: "picked_up", fulfillment: "pickup", daysAgo: 10, method: "debit" },
    { status: "cancelled", fulfillment: "shipping", daysAgo: 9, method: "abitab" },
    { status: "shipped", fulfillment: "shipping", daysAgo: 4, method: "visa" },
    { status: "shipped", fulfillment: "shipping", daysAgo: 3, method: "oca" },
    { status: "ready_for_pickup", fulfillment: "pickup", daysAgo: 2, method: "visa" },
    { status: "ready_for_pickup", fulfillment: "pickup", daysAgo: 1, method: "mercadopago" },
    { status: "preparing", fulfillment: "shipping", daysAgo: 1, method: "mastercard" },
    { status: "paid", fulfillment: "pickup", daysAgo: 0, method: "oca" },
    { status: "paid", fulfillment: "shipping", daysAgo: 0, method: "visa" },
  ];
  const names = [["Martina", "Pereira"], ["Santiago", "Rodríguez"], ["Lucía", "Fernández"], ["Joaquín", "González"], ["Valentina", "Silva"], ["Mateo", "Martínez"], ["Sofía", "López"], ["Federico", "Sosa"], ["Camila", "Suárez"], ["Agustín", "Díaz"], ["Florencia", "Méndez"], ["Nicolás", "Castro"], ["Paula", "Núñez"]];
  let i = 0;
  for (const o of plan) {
    const [first, last] = names[i % names.length];
    const picks = [variants[(i * 37) % variants.length], ...(i % 3 === 0 ? [variants[(i * 53 + 11) % variants.length]] : [])];
    const subtotal = picks.reduce((a, v) => a + v.price, 0);
    const shipping = o.fulfillment === "shipping" ? (subtotal >= 9000 ? 0 : 190) : 0;
    const total = subtotal + shipping;
    const num = (await t.query<{ n: string }>("select nextval('order_number_seq')::text as n"))[0].n;
    const created = `now() - interval '${o.daysAgo} days' - interval '${(i * 97) % 600} minutes'`;
    const paymentStatus = o.status === "cancelled" ? "cancelled" : "approved";
    const [{ id }] = await t.query<{ id: string }>(
      `insert into orders (number, access_token, email, phone, first_name, last_name, status, payment_status, fulfillment, shipping_method, shipping_zone, shipping_address, pickup_location_id, pickup_code, billing, subtotal, shipping_cost, total, payment_method, installments, carrier, tracking_number, is_demo, created_at, updated_at, paid_at)
       values ($1,$2,$3,'099000000',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'{"type":"final"}',$14,$15,$16,$17,1,$18,$19,true, ${created}, ${created}, ${paymentStatus === "approved" ? created : "null"}) returning id`,
      [`PRL-${num}`, randomToken(24), `demo.${first.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}@example.com`, first, last, o.status, paymentStatus, o.fulfillment,
        o.fulfillment === "shipping" ? "standard" : null, o.fulfillment === "shipping" ? "montevideo" : null,
        o.fulfillment === "shipping" ? JSON.stringify({ department: "Montevideo", city: "Montevideo", street: "Calle de ejemplo", number: String(1000 + i * 7), apartment: "", postalCode: "11300", notes: "" }) : null,
        o.fulfillment === "pickup" ? STORE_ID : null, o.fulfillment === "pickup" ? humanCode() : null,
        subtotal, shipping, total, o.method, o.status === "shipped" || o.status === "delivered" ? "Operador a definir" : null, o.status === "shipped" || o.status === "delivered" ? `DEMO${100000 + i}` : null],
    );
    for (const v of picks) {
      await t.query("insert into order_items (order_id, product_id, variant_id, sku, name, color_name, size, qty, unit_price, line_total, location_id, image) values ($1,$2,$3,$3,$4,$5,$6,1,$7,$7,$8,$9)",
        [id, v.product_id, v.id, v.name, v.color_name, v.size, v.price, WAREHOUSE_ID, v.images[0]?.url ?? null]);
      if (o.status !== "cancelled") {
        await t.query("update inventory set on_hand = on_hand - 1 where variant_id = $1 and location_id = $2 and on_hand > 0", [v.id, WAREHOUSE_ID]);
        await t.query("insert into inventory_movements (variant_id, location_id, delta_on_hand, reason, ref, actor) values ($1,$2,-1,'Venta (pedido demo)',$3,'seed')", [v.id, WAREHOUSE_ID, `PRL-${num}`]);
      }
    }
    await t.query(`insert into payments (order_id, provider, method, status, amount, installments, provider_ref, created_at) values ($1,'sandbox',$2,$3,$4,1,$5, ${created})`, [id, o.method, paymentStatus, total, `SBX-DEMO-${num}`]);
    await t.query(`insert into order_events (order_id, type, message, actor, created_at) values ($1,'created','Pedido creado (dato de demostración)','seed', ${created})`, [id]);
    i++;
  }
}

export async function seedIfEmpty(db: Database) {
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from products");
  if (n > 0) return;
  await db.tx(async (t) => {
    await seedCatalog(t);
    await seedConfig(t);
    await seedUsers(t);
    await seedDemoOrders(t);
  });
}
