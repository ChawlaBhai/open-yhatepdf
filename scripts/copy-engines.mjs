/**
 * Copies the engines out of node_modules into public/, so the browser gets them from this site and never from somebody else's server.
 * npm runs it after every install. The copies are not in git: package-lock.json decides which versions they are.
 */
import { cpSync, mkdirSync, rmSync } from "node:fs";

const root = new URL("../", import.meta.url), from = name => new URL(`node_modules/${name}`, root), to = name => new URL(`public/${name}`, root);
for (const folder of ["pdfjs", "tesseract", "wasm"]) { rmSync(to(folder), { recursive: true, force: true }); mkdirSync(to(folder), { recursive: true }); }

// PDF.js: its worker, and the fonts, character maps and decoders it asks for when a file needs them.
cpSync(from("pdfjs-dist/build/pdf.worker.min.mjs"), to("pdf.worker.min.mjs"));
for (const folder of ["cmaps", "iccs", "standard_fonts", "wasm"]) cpSync(from(`pdfjs-dist/${folder}`), to(`pdfjs/${folder}`), { recursive: true, filter: path => !/quickjs/i.test(path) }); // quickjs runs scripts inside PDFs, which this site never does
// qpdf
cpSync(from("pdfstudio/dist/wasm/qpdf.wasm"), to("wasm/qpdf.wasm"));
// Tesseract, and what each language looks like. A new language is one more package and one more name here (see READS in lib/pdf-client.ts).
cpSync(from("tesseract.js/dist/worker.min.js"), to("tesseract/worker.min.js"));
cpSync(from("tesseract.js-core/tesseract-core-simd-lstm.wasm.js"), to("tesseract/tesseract-core-simd-lstm.wasm.js"));
for (const language of ["eng", "hin"]) cpSync(from(`@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`), to(`tesseract/${language}.traineddata.gz`));
console.log("engines copied to public/");
