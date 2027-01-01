import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import AppShell from "@/components/AppShell";
import Offline from "@/components/Offline";
import { absoluteUrl, siteDescription, siteName, siteUrl } from "@/lib/site";
import { UPLOAD_WATCH } from "@/lib/uploads";
import "./globals.css";

const print = localFont({ src: "./fonts/archivo.woff2", variable: "--font-print", weight: "400 900", declarations: [{ prop: "font-stretch", value: "100% 125%" }], display: "swap", adjustFontFallback: "Arial" });
const pen = localFont({ src: "./fonts/reenie.woff2", variable: "--font-pen", display: "swap", preload: false, adjustFontFallback: false });

const title = "yHatePDF: free PDF tools that never upload your file";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s | yHatePDF" }, description: siteDescription, applicationName: siteName,
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "en_US", url: siteUrl, siteName, title, description: siteDescription, images: [{ url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: "yHatePDF: 52 PDF tools that run in your browser" }] },
  twitter: { card: "summary_large_image", title, description: siteDescription, images: [absoluteUrl("/opengraph-image")] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/favicon.svg", type: "image/svg+xml" }], shortcut: "/favicon.ico", apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }] },
};
export const viewport: Viewport = { themeColor: "#14664f" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const data = { "@context": "https://schema.org", "@graph": [
    { "@type": "Organization", "@id": `${siteUrl}/#org`, name: siteName, url: siteUrl, description: siteDescription, logo: absoluteUrl("/favicon.svg") },
    { "@type": "WebSite", "@id": `${siteUrl}/#site`, name: siteName, alternateName: "Why Hate PDF", url: siteUrl, description: siteDescription, inLanguage: "en", publisher: { "@id": `${siteUrl}/#org` } },
    { "@type": "SoftwareApplication", name: siteName, url: siteUrl, applicationCategory: "UtilitiesApplication", operatingSystem: "Any, in a web browser", isAccessibleForFree: true, description: siteDescription, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } },
  ] };
  return <html lang="en" className={`${print.variable} ${pen.variable}`} suppressHydrationWarning><head>
    <script dangerouslySetInnerHTML={{ __html: `${UPLOAD_WATCH};try{if(localStorage.getItem('yhatepdf_theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}` }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  </head><body><AppShell>{children}</AppShell><Offline /></body></html>;
}
