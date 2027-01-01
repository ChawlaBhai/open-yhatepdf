import { PDFDocument, PDFName, type PDFFont, type PDFPage, StandardFonts, concatTransformationMatrix, popGraphicsState, pushGraphicsState, rgb, type Color } from "pdf-lib";

/**
 * Many PDFs are stored lying on their side with a note that says "turn me", or with a crop box that starts somewhere odd.
 * This draws in the page as people read it: x from its left edge, y up from its bottom edge.
 */
export async function onPageAsRead(page: PDFPage, draw: (width: number, height: number) => void | Promise<void>) {
  const box = page.getCropBox(), turn = ((page.getRotation().angle % 360) + 360) % 360;
  const { x, y, width: w, height: h } = box; const side = turn === 90 || turn === 270;
  const matrix: [number, number, number, number, number, number] = turn === 90 ? [0, 1, -1, 0, x + w, y] : turn === 180 ? [-1, 0, 0, -1, x + w, y + h] : turn === 270 ? [0, -1, 1, 0, x, y + h] : [1, 0, 0, 1, x, y];
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...matrix));
  try { await draw(side ? h : w, side ? w : h); } finally { page.pushOperators(popGraphicsState()); }
}

/** Turn what is drawn clockwise around a point, like CSS does. Inside, the point is 0,0. */
export async function turned(page: PDFPage, cx: number, cy: number, clockwise: number, draw: () => void | Promise<void>) {
  const a = -clockwise * Math.PI / 180;
  page.pushOperators(pushGraphicsState(), concatTransformationMatrix(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), cx, cy));
  try { await draw(); } finally { page.pushOperators(popGraphicsState()); }
}

export type TextStyle = "regular" | "bold" | "italic" | "bolditalic" | "mono" | "signature";
const FACES: Record<TextStyle, { font: StandardFonts; css: (size: number) => string }> = {
  regular: { font: StandardFonts.Helvetica, css: size => `400 ${size}px Helvetica, Arial, sans-serif` },
  bold: { font: StandardFonts.HelveticaBold, css: size => `700 ${size}px Helvetica, Arial, sans-serif` },
  italic: { font: StandardFonts.HelveticaOblique, css: size => `italic 400 ${size}px Helvetica, Arial, sans-serif` },
  bolditalic: { font: StandardFonts.HelveticaBoldOblique, css: size => `italic 700 ${size}px Helvetica, Arial, sans-serif` },
  mono: { font: StandardFonts.Courier, css: size => `400 ${size}px Courier, monospace` },
  signature: { font: StandardFonts.TimesRomanItalic, css: size => `italic 400 ${size}px Georgia, serif` },
};
const SHARP = 4; // how much finer than the page a drawn picture of a word is
let pen: CanvasRenderingContext2D | null = null;
const canvasPen = () => (pen ??= document.createElement("canvas").getContext("2d")!);

/**
 * Writes words. The fonts built into every PDF only know Latin letters, so anything else (Hindi, the rupee sign, emoji)
 * is drawn by the browser with the device's own fonts and placed as a small sharp picture.
 */
export class Ink {
  private fonts = new Map<TextStyle, PDFFont>(); private pictures = new Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>();
  /** True once something had to be drawn as a picture. */
  drew = false;
  private constructor(private pdf: PDFDocument) {}
  static async for(pdf: PDFDocument, ...styles: TextStyle[]) { const ink = new Ink(pdf); for (const s of styles.length ? styles : ["regular" as const]) ink.fonts.set(s, await pdf.embedFont(FACES[s].font)); return ink; }
  private face(style: TextStyle) { const f = this.fonts.get(style); if (!f) throw new Error("Font not ready."); return f; }
  private writes(text: string, style: TextStyle) { try { this.face(style).encodeText(text); return true; } catch { return false; } }
  width(text: string, size: number, style: TextStyle = "regular") {
    if (this.writes(text, style)) return this.face(style).widthOfTextAtSize(text, size);
    const c = canvasPen(); c.font = FACES[style].css(size * SHARP); return c.measureText(text).width / SHARP;
  }
  /** x and y are where the first letter stands. */
  async text(page: PDFPage, text: string, o: { x: number; y: number; size: number; style?: TextStyle; color?: Color & { red?: number; green?: number; blue?: number }; opacity?: number }) {
    const style = o.style ?? "regular", color = o.color ?? rgb(.08, .08, .1); if (!text) return;
    if (this.writes(text, style)) { page.drawText(text, { x: o.x, y: o.y, size: o.size, font: this.face(style), color, opacity: o.opacity }); return; }
    const picture = await this.picture(text, o.size, style, color); page.drawImage(picture, { x: o.x - o.size * .5, y: o.y - o.size * .6, width: picture.width / SHARP, height: picture.height / SHARP, opacity: o.opacity });
  }
  private async picture(text: string, size: number, style: TextStyle, color: Color & { red?: number; green?: number; blue?: number }) {
    this.drew = true; const { red = 0, green = 0, blue = 0 } = color; const css = `rgb(${red * 255 | 0},${green * 255 | 0},${blue * 255 | 0})`, id = [text, style, size, css].join("|");
    let picture = this.pictures.get(id); const width = this.width(text, size, style);
    if (!picture) {
      const canvas = document.createElement("canvas"); canvas.width = Math.ceil((width + size) * SHARP); canvas.height = Math.ceil(size * 2 * SHARP);
      const c = canvas.getContext("2d")!; c.font = FACES[style].css(size * SHARP); c.fillStyle = css; c.fillText(text, size * .5 * SHARP, size * 1.4 * SHARP);
      picture = await this.pdf.embedPng(canvas.toDataURL("image/png")); this.pictures.set(id, picture);
    }
    return picture;
  }
  /** The same words as a small drawing of their own, for boxes in forms. */
  async stamp(lines: { line: string; x: number; y: number }[], size: number, width: number, height: number) {
    const { context } = this.pdf, ink = rgb(.08, .08, .1), Font = context.obj({ Ink: this.face("regular").ref }), XObject = context.obj({}); let out = "/Tx BMC q\n";
    for (const [i, { line, x, y }] of lines.entries()) if (line) { if (this.writes(line, "regular")) out += `BT /Ink ${size.toFixed(2)} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${this.face("regular").encodeText(line)} Tj ET\n`; else { const p = await this.picture(line, size, "regular", ink); XObject.set(PDFName.of(`W${i}`), p.ref); out += `q ${p.width / SHARP} 0 0 ${p.height / SHARP} ${(x - size * .5).toFixed(2)} ${(y - size * .6).toFixed(2)} cm /W${i} Do Q\n`; } }
    return context.register(context.stream(`${out}Q EMC`, { Type: "XObject", Subtype: "Form", BBox: [0, 0, width, height], Resources: context.obj({ Font, XObject }) }));
  }
  /** Break text into lines no wider than `width`. Words that are too long on their own are cut. */
  wrap(text: string, size: number, width: number, style: TextStyle = "regular") {
    const lines: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let line = "";
      for (let word of paragraph.split(/\s+/)) {
        while (this.width(word, size, style) > width && word.length > 1) { let n = word.length - 1; while (n > 1 && this.width(word.slice(0, n), size, style) > width) n--; if (line) { lines.push(line); line = ""; } lines.push(word.slice(0, n)); word = word.slice(n); }
        const next = line ? `${line} ${word}` : word; if (line && this.width(next, size, style) > width) { lines.push(line); line = word; } else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
}
