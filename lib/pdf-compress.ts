import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, decodePDFRawStream } from "pdf-lib";
import type { Say } from "@/lib/pdf-types";

/** Shrinks the pictures inside a PDF one by one and leaves everything else (text, links, forms) as it is. */
const name = (dict: PDFDict, key: string) => { const v = dict.lookup(PDFName.of(key)); return v instanceof PDFName ? v.decodeText() : v instanceof PDFArray && v.size() === 1 && v.lookup(0) instanceof PDFName ? (v.lookup(0) as PDFName).decodeText() : v ? "?" : ""; };
const number = (dict: PDFDict, key: string) => { const v = dict.lookup(PDFName.of(key)); return v instanceof PDFNumber ? v.asNumber() : 0; };
function channels(dict: PDFDict) {
  const v = dict.lookup(PDFName.of("ColorSpace")); if (v instanceof PDFName) return { DeviceRGB: 3, DeviceGray: 1, RGB: 3, G: 1 }[v.decodeText()] ?? 0;
  if (v instanceof PDFArray && v.lookup(0) instanceof PDFName) { const kind = (v.lookup(0) as PDFName).decodeText(); if (kind === "CalRGB") return 3; if (kind === "CalGray") return 1; if (kind === "ICCBased") { const p = v.lookup(1) as { dict?: PDFDict }; const n = p?.dict ? number(p.dict, "N") : 0; return n === 1 || n === 3 ? n : 0; } }
  return 0;
}
/** Undo the "store only the difference to the neighbour" step most writers use. */
function unpredict(data: Uint8Array, dict: PDFDict, w: number, h: number, n: number) {
  let parms = dict.lookup(PDFName.of("DecodeParms")); if (parms instanceof PDFArray) parms = parms.lookup(0); const predictor = parms instanceof PDFDict ? number(parms, "Predictor") : 1; if (predictor < 2) return data; if (predictor < 10) return null;
  const stride = w * n, out = new Uint8Array(stride * h); if (data.length < (stride + 1) * h) return null;
  for (let y = 0; y < h; y++) { const kind = data[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride; for (let i = 0; i < stride; i++) { const a = i >= n ? out[to + i - n] : 0, b = y ? out[to + i - stride] : 0, c = y && i >= n ? out[to + i - stride - n] : 0; let add = 0; if (kind === 1) add = a; else if (kind === 2) add = b; else if (kind === 3) add = (a + b) >> 1; else if (kind === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; } out[to + i] = data[from + i] + add; } }
  return out;
}
async function decode(stream: PDFRawStream, w: number, h: number, n: number): Promise<CanvasImageSource | null> {
  const filter = name(stream.dict, "Filter");
  if (filter === "DCTDecode" || filter === "DCT") return createImageBitmap(new Blob([new Uint8Array(stream.getContents())], { type: "image/jpeg" }), { imageOrientation: "none", colorSpaceConversion: "none" });
  if (filter && filter !== "FlateDecode" && filter !== "LZWDecode") return null;
  const data = unpredict(decodePDFRawStream(stream).decode(), stream.dict, w, h, n); if (!data || data.length < w * h * n) return null;
  const image = new ImageData(w, h); for (let i = 0, j = 0; j < image.data.length; i += n, j += 4) { image.data[j] = data[i]; image.data[j + 1] = data[n === 3 ? i + 1 : i]; image.data[j + 2] = data[n === 3 ? i + 2 : i]; image.data[j + 3] = 255; }
  return createImageBitmap(image);
}
export async function shrinkPictures(pdf: PDFDocument, longest: number, quality: number, say?: Say) {
  const all = pdf.context.enumerateIndirectObjects().filter((e): e is [PDFRef, PDFRawStream] => e[1] instanceof PDFRawStream && name(e[1].dict, "Subtype") === "Image"); let done = 0, smaller = 0;
  for (const [ref, stream] of all) {
    const d = stream.dict, w = number(d, "Width"), h = number(d, "Height"), n = channels(d); say?.(`Squashing picture ${++done} of ${all.length}`);
    if (!n || w * h < 9000 || number(d, "BitsPerComponent") !== 8 || d.has(PDFName.of("Decode")) || d.has(PDFName.of("Mask")) || d.has(PDFName.of("ImageMask")) || w * h > 12e7) continue;
    const mask = d.lookup(PDFName.of("SMask")); if (mask instanceof PDFRawStream && mask.dict.has(PDFName.of("Matte"))) continue;
    try {
      const source = await decode(stream, w, h, n); if (!source) continue; const scale = Math.min(1, longest / Math.max(w, h)), canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
      const c = canvas.getContext("2d", { alpha: false })!; c.imageSmoothingQuality = "high"; c.drawImage(source, 0, 0, canvas.width, canvas.height); if (source instanceof ImageBitmap) source.close();
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/jpeg", quality)); if (!blob || blob.size > stream.getContentsSize() * .9) continue;
      const dict = d.clone(pdf.context); dict.set(PDFName.of("Width"), PDFNumber.of(canvas.width)); dict.set(PDFName.of("Height"), PDFNumber.of(canvas.height)); dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB")); dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode")); dict.delete(PDFName.of("DecodeParms"));
      pdf.context.assign(ref, PDFRawStream.of(dict, new Uint8Array(await blob.arrayBuffer()))); smaller++;
    } catch { /* an unusual picture stays as it was */ }
  }
  return smaller;
}
