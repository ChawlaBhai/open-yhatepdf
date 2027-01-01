import type { Metadata } from "next";

/** The address of your site, used in canonical links, the sitemap and sharing pictures. Set NEXT_PUBLIC_SITE_URL when you put it online. */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const siteName = "yHatePDF";
/** Where people write when something breaks. Leave NEXT_PUBLIC_SUPPORT_EMAIL empty and the site shows no contact line. */
export const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
export const supportLink = `mailto:${support.replaceAll("+", "%2B")}?subject=${siteName}`;
export const siteDescription = "52 free PDF tools that run inside your browser: merge, split, compress, convert, sign, lock and redact. No account, no watermark, and your files are never uploaded.";
export const absoluteUrl = (path = "/") => new URL(path, `${siteUrl}/`).toString();
/** Bump when the pages really change. The sitemap reads it. */
export const lastChanged = "2027-01-01";
/** Head of a page that is not a tool. Without its own Open Graph part a page would be shared with the title and address of the front page. */
export function pageMeta(path: string, title: string, description: string): Metadata {
  const full = `${title} | ${siteName}`, images = [{ url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: "yHatePDF: 52 PDF tools that run in your browser" }];
  return { title, description, alternates: { canonical: path }, openGraph: { type: "website", siteName, title: full, description, url: absoluteUrl(path), images }, twitter: { card: "summary_large_image", title: full, description, images: images.map(i => i.url) } };
}
