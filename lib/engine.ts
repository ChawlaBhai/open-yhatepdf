/** The heavy part, fetched the moment a file is on its way and not before. */
type Engine = typeof import("@/lib/pdf-client"); let engine: Promise<Engine> | null = null;
export const loadEngine = () => (engine ??= import("@/lib/pdf-client").catch(cause => { engine = null; throw new Error("The PDF engine didn't load. Check your connection and try again. Your file is fine.", { cause }); }));
export const loadOffice = () => import("@/lib/office-client");
/** Call when a file is probably coming: hover, focus, a finger on the drop area. The viewer comes along too. */
export function warmUp() { void loadEngine().then(e => e.warmViewer()).catch(() => undefined); }

/** The scan reader's parts: the reader, its engine, and what one language looks like. All from this site. */
export const READER = { workerPath: "/tesseract/worker.min.js", corePath: "/tesseract/tesseract-core-simd-lstm.wasm.js", langPath: "/tesseract" };
export const fetchReader = (languages: string[]) => Promise.all([import("tesseract.js"), ...[READER.workerPath, READER.corePath, ...languages.map(code => `${READER.langPath}/${code}.traineddata.gz`)].map(part => fetch(part).then(got => { if (!got.ok) throw new Error("Failed to fetch a part of the scan reader."); return got.arrayBuffer(); }))]);

/** Once a file is in, fetch whatever this tool will still need, so the job can be finished without a connection. (The scan reader is 7 MB, so it is only fetched when a scan is really there.) */
export function prepare(tool: string, hasFile = true) {
  const parts: Promise<unknown>[] = [loadEngine()]; if (tool === "ocr" && hasFile) parts.push(fetchReader(["eng"]));
  if (tool === "compress" || tool === "home") parts.push(import("@/lib/pdf-compress")); if (tool === "home" || /^(create-pdf|markdown-to-pdf|csv-to-pdf|html-to-pdf|word-to-pdf|excel-to-pdf)$/.test(tool)) parts.push(import("@/lib/pdf-flow"));
  if (/^(split|pdf-to-(jpg|png|webp|zip)|extract-images|powerpoint-to-pdf)$/.test(tool)) parts.push(import("jszip")); if (/^(protect|unlock|repair)$/.test(tool)) parts.push(loadEngine().then(e => e.toolkit()));
  if (/word|excel|powerpoint/.test(tool)) parts.push(loadOffice()); if (tool === "word-to-pdf") parts.push(import("mammoth")); if (tool === "pdf-to-word") parts.push(import("docx")); if (/excel/.test(tool)) parts.push(import("exceljs")); if (tool === "pdf-to-powerpoint") parts.push(import("pptxgenjs"));
  void Promise.all(parts).catch(() => undefined);
}
/** Say what went wrong in words. */
export function explain(cause: unknown) {
  if (cause instanceof Error && (cause.name === "ChunkLoadError" || /Failed to fetch|Loading chunk|dynamically imported|NetworkError/i.test(cause.message))) return "You seem to be offline and one part of this tool isn't here yet. Connect once, then try again. Your file is fine.";
  return cause instanceof Error && cause.message ? cause.message : "Something went wrong with this file.";
}

/** Small jobs are done before the second tap of a double tap lands. One file is enough. */
let last = { name: "", at: -1e4 };
export function save(made: { blob: Blob; name: string }) {
  const at = performance.now(); if (made.name === last.name && at - last.at < 800) return; last = { name: made.name, at };
  const url = URL.createObjectURL(made.blob), link = document.createElement("a"); link.href = url; link.download = made.name;
  link.click(); // never added to the page, so no other script can read the file's name from it
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const size = (bytes: number) => bytes < 1000 ? `${bytes} bytes` : bytes < 1048576 ? `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;

/** Carries a file from one tool to the next without asking for it again. It lives in memory and dies with the tab. */
let waiting: File[] = [];
export const handOver = (files: File[]) => { waiting = files; };
export const takeOver = () => { const files = waiting; waiting = []; return files; };
/** A message that shows up below a long list of pages is no message. Use as a ref. */
export const intoView = (element: HTMLElement | null) => element?.scrollIntoView({ block: "nearest" });
