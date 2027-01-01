import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFObject, type PDFPage, PDFRawStream, PDFRef, PDFStream, PDFString, concatTransformationMatrix, drawObject, popGraphicsState, pushGraphicsState } from "pdf-lib";
import type { Ink } from "@/lib/pdf-ink";

const key = (name: string) => PDFName.of(name);
/** Fields hand their settings down to their boxes. */
function inherited(dict: PDFDict, name: string) { for (let d: PDFObject | undefined = dict, n = 0; d instanceof PDFDict && n < 32; d = d.lookup(key("Parent")), n++) { const v = d.lookup(key(name)); if (v) return v; } }
const numbers = (value: PDFObject | undefined) => value instanceof PDFArray ? value.asArray().map((_, i) => { const n = value.lookup(i); return n instanceof PDFNumber ? n.asNumber() : 0; }) : [];
const words = (value: PDFObject | undefined): string => value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : value instanceof PDFArray ? value.asArray().map((_, i) => words(value.lookup(i))).filter(Boolean).join(", ") : "";
function boxesOn(page: PDFPage) {
  const list = page.node.lookup(key("Annots")); if (!(list instanceof PDFArray)) return [];
  return list.asArray().flatMap((entry, at) => { const dict = page.doc.context.lookup(entry); return dict instanceof PDFDict && dict.lookup(key("Subtype")) === key("Widget") ? [{ dict, at, list }] : []; });
}
const frame = (dict: PDFDict) => { const [a = 0, b = 0, c = 0, d = 0] = numbers(dict.lookup(key("Rect"))); return { x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b) }; };
const picked = (dict: PDFDict) => { const s = dict.lookup(key("AS")); return s instanceof PDFName ? s.decodeText() : ""; };

/** Some programs store an answer without its picture and leave the drawing to the reader. Draw it, or it is lost once the page moves. */
export async function drawAnswers(pdf: PDFDocument, ink: () => Promise<Ink>) {
  for (const page of pdf.getPages()) for (const { dict } of boxesOn(page)) {
    const look = dict.lookup(key("AP")); if (look instanceof PDFDict && look.lookup(key("N"))) continue;
    const kind = inherited(dict, "FT"), { w, h } = frame(dict); if (!(kind instanceof PDFName) || w < 3 || h < 3) continue; const name = kind.decodeText(), flags = inherited(dict, "Ff"), many = flags instanceof PDFNumber && !!(flags.asNumber() & 4096); if (flags instanceof PDFNumber && name === "Tx" && flags.asNumber() & 8192) continue; // a password box
    const text = name === "Tx" || name === "Ch" ? words(inherited(dict, "V")) : name === "Btn" && picked(dict) && picked(dict) !== "Off" ? "X" : ""; if (!text.trim()) continue;
    const pen = await ink(), style = inherited(dict, "DA"), asked = /([\d.]+)\s+Tf/.exec(words(style))?.[1]; let size = Number(asked) || Math.min(12, h * .7); const room = Math.max(4, w - 4);
    let lines = many ? pen.wrap(text, size, room) : [text.replace(/\s+/g, " ")]; while (size > 4 && (many ? lines.length * size * 1.25 > h : pen.width(lines[0], size) > room || size > h * .9)) { size *= .92; if (many) lines = pen.wrap(text, size, room); }
    const appearance = await pen.stamp(lines.map((line, i) => ({ line, x: 2, y: many ? h - size * (1.05 + i * 1.25) : (h - size * .7) / 2 })), size, w, h); dict.set(key("AP"), pdf.context.obj({ N: appearance }));
  }
}

/** Presses every form box into the page as it looks now, then takes the form away. Boxes that show nothing are simply removed. */
export function pressForm(pdf: PDFDocument) {
  const fields = new Set<PDFDict>();
  for (const page of pdf.getPages()) {
    const boxes = boxesOn(page); if (!boxes.length) continue;
    for (const { dict } of boxes) {
      const up = dict.lookup(key("Parent")); fields.add(!dict.has(key("T")) && up instanceof PDFDict ? up : dict);
      const flag = dict.lookup(key("F")); if (flag instanceof PDFNumber && flag.asNumber() & 34) continue; // hidden
      const look = dict.lookup(key("AP")); if (!(look instanceof PDFDict)) continue; let ref = look.get(key("N")), form = pdf.context.lookup(ref); if (form instanceof PDFDict) { ref = form.get(key(picked(dict) || "Off")); form = pdf.context.lookup(ref); }
      if (!(form instanceof PDFStream) || !(ref instanceof PDFRef)) continue; if (form instanceof PDFRawStream) { form.dict.set(key("Type"), key("XObject")); form.dict.set(key("Subtype"), key("Form")); }
      const [l = 0, b = 0, r = 0, t = 0] = numbers(form.dict.lookup(key("BBox"))), given = numbers(form.dict.lookup(key("Matrix"))), m = given.length === 6 ? given : [1, 0, 0, 1, 0, 0]; const xs: number[] = [], ys: number[] = []; for (const [x, y] of [[l, b], [r, b], [l, t], [r, t]]) { xs.push(m[0] * x + m[2] * y + m[4]); ys.push(m[1] * x + m[3] * y + m[5]); }
      const left = Math.min(...xs), low = Math.min(...ys), wide = Math.max(...xs) - left, high = Math.max(...ys) - low, box = frame(dict); if (!wide || !high) continue; const sx = box.w / wide, sy = box.h / high;
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(sx, 0, 0, sy, box.x - left * sx, box.y - low * sy), drawObject(page.node.newXObject("Answer", ref)), popGraphicsState());
    }
    const { list } = boxes[0]; for (const { at } of boxes.reverse()) list.remove(at);
  }
  pdf.catalog.delete(key("AcroForm")); return fields.size;
}
