import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const caslonDisplay = localFont({ src: "../fonts/caslon-display-400.woff2", variable: "--font-caslon-display", weight: "400", display: "swap", preload: true });
const caslonText = localFont({
  src: [
    { path: "../fonts/caslon-text-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/caslon-text-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-caslon-text", display: "swap", preload: false,
});
const hanken = localFont({ src: "../fonts/hanken-grotesk-var.woff2", variable: "--font-hanken", weight: "300 700", display: "swap", preload: true });

const indexable = process.env.SITE_INDEXABLE === "true";
const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Polo Ralph Lauren Uruguay · Prototipo de tienda online", template: "%s · Polo Ralph Lauren Uruguay (prototipo)" },
  description: "Prototipo comercial privado de la tienda online de Polo Ralph Lauren en Uruguay, con retiro en Boulevard Punta Carretas.",
  applicationName: "Polo Ralph Lauren Uruguay — prototipo",
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  openGraph: { type: "website", locale: "es_UY", siteName: "Polo Ralph Lauren Uruguay (prototipo)" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0c1b36", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-UY" className={`${caslonDisplay.variable} ${caslonText.variable} ${hanken.variable}`} suppressHydrationWarning>
      <head>
        {/* Habilita animaciones de aparición solo con JS activo: sin JS el contenido se ve igual. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
