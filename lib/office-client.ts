import { readParagraphs, readTextRows, renderPageImages, outputName, htmlToPdf, sheetsToPdf, JOINED, LOSSY, NO_TEXT } from "@/lib/pdf-client";
import type { Made } from "@/lib/pdf-types";

/** Office files: either the words and the numbers, or the exact look, never both. Each tool says which one you get. */
const DAMAGED = (file: File, kind: string) => new Error(`${file.name} is not a ${kind} this tool can open. Old .doc, .xls and .ppt files need saving in the newer format first.`);

export async function pdfToWord(file: File, indices: number[]): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const pages = await readParagraphs(file, indices); if (!pages.some(p => p.parts.length)) throw new Error(NO_TEXT);
  const { Document, HeadingLevel, Packer, Paragraph } = await import("docx");
  const children = pages.flatMap((page, i) => (page.parts.length ? page.parts : [{ text: "", heading: false }]).map((part, n) => new Paragraph({ text: part.text, heading: part.heading ? HeadingLevel.HEADING_2 : undefined, pageBreakBefore: i > 0 && n === 0, spacing: { after: 120 } })));
  return { blob: await Packer.toBlob(new Document({ sections: [{ children }] })), name: outputName("editable-text", [file], `${pages.length}-pages`, "docx"), said: `The words, headings and page breaks came over. Pictures and the exact layout did not.${pages.some(p => p.parts.some(x => JOINED.test(x.text))) ? ` ${LOSSY}` : ""}` };
}
export async function wordToPdf(file: File): Promise<Made> {
  const mammoth = await import("mammoth"); let html = ""; try { html = (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value; } catch { throw DAMAGED(file, "Word file (.docx)"); }
  if (!html.trim()) throw new Error("There are no words in this Word file."); const made = await htmlToPdf(html, [file], "word"); return { ...made, said: ["Words, headings, lists and tables came over. Pictures and the original look did not.", made.said].filter(Boolean).join(" ") };
}
async function slidesOf(file: File) {
  const JSZip = (await import("jszip")).default; let zip: Awaited<ReturnType<typeof JSZip.loadAsync>>; try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch { throw DAMAGED(file, "PowerPoint file (.pptx)"); }
  const names = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0])); const A = "http://schemas.openxmlformats.org/drawingml/2006/main"; const slides: string[][] = [];
  for (const name of names) { const doc = new DOMParser().parseFromString(await zip.file(name)!.async("string"), "application/xml"); slides.push([...doc.getElementsByTagNameNS(A, "p")].map(p => [...p.getElementsByTagNameNS(A, "t")].map(t => t.textContent ?? "").join("").trim()).filter(Boolean)); }
  if (!slides.length) throw DAMAGED(file, "PowerPoint file (.pptx)"); return slides;
}
type Sheet = { name: string; rows: string[][] };
async function sheetsOf(file: File): Promise<Sheet[]> {
  const ExcelJS = (await import("exceljs")).default; const book = new ExcelJS.Workbook(); try { await book.xlsx.load(await file.arrayBuffer() as never); } catch { throw DAMAGED(file, "Excel file (.xlsx)"); }
  return book.worksheets.filter(s => s.state === "visible").map(sheet => { const rows: string[][] = []; sheet.eachRow({ includeEmpty: false }, row => rows.push(Array.from({ length: Math.min(sheet.columnCount, 24) }, (_, i) => shown(row.getCell(i + 1))))); return { name: sheet.name, rows: rows.filter(r => r.some(Boolean)) }; }).filter(s => s.rows.length);
}
export async function previewOfficeFile(file: File, kind: "word" | "excel" | "powerpoint") {
  if (kind === "word") { const mammoth = await import("mammoth"); try { return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value.trim().slice(0, 5000) || "No words found in it."; } catch { throw DAMAGED(file, "Word file (.docx)"); } }
  if (kind === "powerpoint") return (await slidesOf(file)).slice(0, 12).map((lines, i) => `Slide ${i + 1}\n${lines.join("\n") || "(no text)"}`).join("\n\n").slice(0, 5000);
  return (await sheetsOf(file)).map(s => `${s.name} (${s.rows.length} rows)\n${s.rows.slice(0, 12).map(r => r.slice(0, 8).join("  |  ")).join("\n")}`).join("\n\n").slice(0, 5000) || "Every sheet in it is empty.";
}
export async function powerPointToPdf(file: File): Promise<Made> {
  const slides = await slidesOf(file); const [{ PDFDocument, rgb }, { Ink }] = await Promise.all([import("pdf-lib"), import("@/lib/pdf-ink")]); const pdf = await PDFDocument.create(), ink = await Ink.for(pdf, "regular", "bold"); let cut = 0;
  for (const [i, lines] of slides.entries()) {
    const page = pdf.addPage([960, 540]); let scale = 1; const lay = () => lines.flatMap((text, n) => { const size = (n ? 20 : 34) * scale; return ink.wrap(text, size, 860, n ? "regular" : "bold").map((line, k) => ({ line, size, bold: !n, gap: k ? 0 : size * .35 })); }); let rows = lay();
    while (rows.reduce((a, r) => a + r.size * 1.3 + r.gap, 0) > 440 && scale > .4) { scale -= .08; rows = lay(); } let y = 490;
    for (const r of rows) { y -= r.size * 1.3 + r.gap; if (y < 30) { cut++; break; } await ink.text(page, r.line, { x: 50, y, size: r.size, style: r.bold ? "bold" : "regular" }); }
    await ink.text(page, String(i + 1), { x: 900, y: 22, size: 11, color: rgb(.5, .5, .5) });
  }
  return { blob: new Blob([new Uint8Array(await pdf.save())], { type: "application/pdf" }), name: outputName("slides", [file], `${slides.length}-slides`), said: `The words of ${slides.length} ${slides.length === 1 ? "slide" : "slides"}, on plain slides. Pictures and design did not come over.${cut ? ` ${cut} very full slides lost their last lines.` : ""}` };
}
export async function pdfToPowerPoint(file: File, indices: number[]): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const PptxGenJS = (await import("pptxgenjs")).default, pptx = new PptxGenJS(); const images = await renderPageImages(file, indices, 2); const { width: w, height: h } = images[0], W = w > h ? 11 : 8.5, H = Math.min(20, W * h / w);
  pptx.defineLayout({ name: "PDF_PAGE", width: W, height: H }); pptx.layout = "PDF_PAGE";
  for (const image of images) { const slide = pptx.addSlide(), scale = Math.min(W / image.width, H / image.height), width = image.width * scale, height = image.height * scale; slide.addImage({ data: image.data, x: (W - width) / 2, y: (H - height) / 2, w: width, h: height, altText: `Page ${image.page} of the PDF` }); }
  return { blob: await pptx.write({ outputType: "blob" }) as Blob, name: outputName("visual-slides", [file], `${images.length}-slides`, "pptx"), said: "Every slide is a picture of its page. It looks exact, but you can't edit the words." };
}
export async function pdfToExcel(file: File, indices: number[]): Promise<Made> {
  if (!indices.length) throw new Error("Pick at least one page."); const pages = await readTextRows(file, indices); if (!pages.some(p => p.length)) throw new Error(NO_TEXT);
  const ExcelJS = (await import("exceljs")).default, book = new ExcelJS.Workbook();
  pages.forEach((rows, i) => { const sheet = book.addWorksheet(`Page ${indices[i] + 1}`); for (const row of rows) sheet.addRow(row.map(cell => /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(cell) ? Number(cell) : cell)); sheet.columns.forEach(column => { column.width = Math.min(60, Math.max(12, (column.values || []).reduce<number>((longest, value) => Math.max(longest, String(value ?? "").length), 0) + 2)); }); });
  return { blob: new Blob([new Uint8Array(await book.xlsx.writeBuffer())], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name: outputName("text-grid", [file], `${pages.length}-pages`, "xlsx"), said: "One sheet per page, one row per line. If a cell was empty in the PDF, the ones after it move left, so check the columns." };
}
/** A number the way the sheet shows it, for the common formats: decimals, thousands, per cent, a currency sign in front. */
function shown(cell: { value: unknown; numFmt?: string }): string {
  let value = cell.value; if (value && typeof value === "object" && "result" in value) value = value.result; if (typeof value !== "number") return printable(cell.value);
  const m = /^([^#0]*)(#,##0|0)(?:\.(0+))?(%?)[^#0]*$/.exec((cell.numFmt ?? "").split(";")[0]); if (!m || /[ymdhs]/i.test(m[1].replace(/"[^"]*"|\[[^\]]*\]/g, ""))) return printable(value);
  const sign = m[1].replace(/\[\$([^\]-]*)[^\]]*\]/g, "$1").replace(/\[[^\]]*\]|["\\]|[_*]./g, ""), digits = m[3]?.length ?? 0; return `${value < 0 ? "-" : ""}${sign}${Math.abs(m[4] ? value * 100 : value).toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: m[2] !== "0" })}${m[4]}`;
}
function printable(value: unknown): string {
  if (value == null) return ""; if (value instanceof Date) return value.toISOString().replace(/T00:00:00\.000Z$/, "").replace("T", " ").slice(0, 16);
  if (typeof value === "object") { if ("error" in value) return String(value.error); if ("result" in value) return printable(value.result); if ("richText" in value && Array.isArray(value.richText)) return value.richText.map((part: { text?: string }) => part.text || "").join(""); if ("text" in value) return printable(value.text); if ("formula" in value || "sharedFormula" in value) return ""; }
  return typeof value === "number" ? String(Number(value.toPrecision(15))) : String(value); // 0.1 + 0.2 is 0.3 on a sheet
}
export async function excelToPdf(file: File): Promise<Made> { const sheets = await sheetsOf(file); if (!sheets.length) throw new Error("Every sheet in this file is empty."); const made = await sheetsToPdf(sheets, file); return { ...made, said: ["The numbers and words, as tables. Colours, charts and formulas did not come over.", made.said].filter(Boolean).join(" ") }; }
