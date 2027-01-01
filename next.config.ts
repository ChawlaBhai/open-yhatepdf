import type { NextConfig } from "next";
import path from "node:path";
import { tools } from "./lib/tools";

// Next bundles webpack internally rather than exposing it as a top-level
// dependency. We use its replacement plugin to ignore guarded Node branches
// in browser-first libraries.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { webpack: bundledWebpack } = require("next/dist/compiled/webpack/webpack");

/**
 * The browser is told what these pages may load and where they may send anything. The answer is: this site. Anything not named
 * here is refused by the browser, whatever a script might try. Each exception has its reason beside it.
 */
const policy = [
  "default-src 'self'", // everything not listed below: from this site only
  // 'unsafe-inline': the pages are built ahead of time, and Next writes each page's data into it as inline scripts that differ per page,
  // so they can be given neither a nonce nor a fixed hash. 'wasm-unsafe-eval': qpdf, the scan reader and the JPEG 2000 decoder are WebAssembly.
  // No 'unsafe-eval'.
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self'", // no inline styles at all
  "img-src 'self' data: blob:", // page previews and signatures are drawn here and shown as data: and blob: pictures
  "font-src 'self' data:",
  "connect-src 'self' blob: data:", // the only places a page may send to or fetch from
  "worker-src 'self' blob:", // the PDF reader and the scan reader work in the background
  "frame-src 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'",
].join("; ");
const forever = [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }];

// The name of this build. The service worker names its cache after it, so every deploy starts with a clean one.
// It is put in the environment so the build's helper processes all use the same name.
const build = process.env.NEXT_PUBLIC_BUILD ||= Date.now().toString(36);

const nextConfig: NextConfig = {
  // next dev would write extra files into this folder
  agentRules: false,
  experimental: { agentUpgrade: false },
  env: { NEXT_PUBLIC_BUILD: build },
  async redirects() {
    // People and other sites say /tools/merge-pdf. Every tool answers to its name with -pdf on the end, and the two that carry it (edit-pdf, create-pdf) answer without.
    const is = (id: string) => tools.some(tool => tool.id === id);
    return tools.flatMap(tool => { const other = tool.id.endsWith("-pdf") ? tool.id.slice(0, -4) : `${tool.id}-pdf`; return is(other) || other.endsWith("-to") ? [] : [{ source: `/tools/${other}`, destination: tool.route, permanent: true }]; });
  },
  async headers() {
    if (process.env.NODE_ENV !== "production") return [];
    return [
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: policy }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      ...["/tesseract/:file*", "/wasm/:file*", "/sample/:file*", "/pdfjs/:file*"].map(source => ({ source, headers: forever })),
    ];
  },
  outputFileTracingRoot: process.cwd(),
  webpack(config) {
    // pdfstudio/qpdf and pptxgenjs contain guarded Node-only branches. The
    // browser paths never execute those imports, but webpack still resolves
    // their `node:` specifiers while producing the client bundle.
    config.resolve.alias = {
      ...config.resolve.alias,
      "node:fs": false,
      "node:fs/promises": false,
      "node:https": false,
      "node:module": false,
      "node:path": false,
      "node:url": false,
      "node:crypto": false,
      "@aws-sdk/client-s3": false, // an optional part of a library under exceljs, never used here
    };
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      https: false,
      module: false,
      path: false,
      url: false,
      crypto: false,
    };
    config.plugins.push(
      new bundledWebpack.NormalModuleReplacementPlugin(
        /^node:(fs(?:\/promises)?|https|module|path|url|crypto)$/,
        path.resolve(process.cwd(), "lib/browser-node-shim.ts"),
      ),
    );
    return config;
  },
};

export default nextConfig;
