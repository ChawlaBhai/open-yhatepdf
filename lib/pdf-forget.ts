import { PDFArray, PDFDict, PDFDocument, PDFName, PDFObject, PDFObjectCopier, PDFPage, type PDFPageLeaf, PDFRawStream, decodePDFRawStream } from "pdf-lib";

/**
 * Pages in a PDF hold on to each other: a link points at the page it jumps to, a form field at its brothers on other pages.
 * Copying one page would carry the others along, unseen but readable. movePages() makes sure that a page which is out is really out.
 */
const key = (name: string) => PDFName.of(name);
const annotsOf = (page: PDFPage) => { const list = page.node.lookup(key("Annots")); return list instanceof PDFArray ? list.asArray().map(a => page.doc.context.lookup(a)).filter((a): a is PDFDict => a instanceof PDFDict) : []; };
const empty = (dict: PDFDict, ...keep: string[]) => { const stay = new Set(keep.map(key)); for (const k of dict.keys()) if (!stay.has(k)) dict.delete(k); };

/** Empties every page that is not in `kept`. */
function forgetOthers(source: PDFDocument, kept: Set<number>) {
  const all = source.getPages(), gone = new Set<PDFObject>(), refs = new Set<PDFObject>();
  if (all.every((_, i) => kept.has(i))) return;
  const parents = new Set<PDFDict>(), above = (dict: PDFDict) => { const up = dict.lookup(key("Parent")); return up instanceof PDFDict ? up : null; };
  // The same button or field can be listed on a kept page too; then it stays.
  const shared = new Set(all.flatMap((page, i) => kept.has(i) ? annotsOf(page) : []));
  all.forEach((page, i) => { if (kept.has(i)) return; refs.add(page.ref); for (const a of annotsOf(page)) if (!shared.has(a)) { const up = above(a); if (up) parents.add(up); empty(a, "Type", "Subtype", "Rect"); gone.add(a); } empty(page.node, "Type", "Parent", "MediaBox"); page.node.set(key("Resources"), source.context.obj({})); });
  // A field whose every box was on those pages takes its value along.
  for (const first of parents) for (let field: PDFDict | null = first; field && !gone.has(field);) { const kids = field.lookup(key("Kids")); if (!(kids instanceof PDFArray) || !kids.asArray().every(k => gone.has(source.context.lookup(k)!))) break; const up = above(field); empty(field, "Kids"); gone.add(field); field = up; }
  all.forEach((page, i) => { if (!kept.has(i)) return; for (const a of annotsOf(page)) { const act = a.lookup(key("A")), to = a.lookup(key("Dest")) ?? (act instanceof PDFDict ? act.lookup(key("D")) : undefined); if (to instanceof PDFArray && to.size() && refs.has(to.get(0))) { a.delete(key("Dest")); a.delete(key("A")); } } onlyUsedPictures(page); });
}
/** Some programs list the pictures of all pages on every page. Keep only the ones this page draws. */
function onlyUsedPictures(page: PDFPage) {
  const resources = page.node.Resources(), pictures = resources?.lookup(key("XObject")); if (!resources || !(pictures instanceof PDFDict) || !pictures.keys().length) return;
  const { context } = page.doc, contents = page.node.Contents(), streams = contents instanceof PDFArray ? contents.asArray().map(s => context.lookup(s)) : [contents]; let drawn = "";
  try { for (const s of streams) if (s instanceof PDFRawStream) drawn += new TextDecoder("latin1").decode(decodePDFRawStream(s).decode()) + "\n"; } catch { return; }
  const used = new Set([...drawn.matchAll(/\/([^\s/<>[\](){}%]+)\s*Do\b/g)].map(m => key(m[1]))); const mine = pictures.clone(context); let cut = 0;
  // An old kind of drawing borrows the page's own list, so then nothing can be ruled out.
  for (const name of used) { const d = mine.lookup(name); if (d instanceof PDFRawStream && d.dict.lookup(key("Subtype")) === key("Form") && !d.dict.has(key("Resources"))) return; }
  for (const name of mine.keys()) if (!used.has(name)) { mine.delete(name); cut++; } if (!cut) return;
  const own = resources.clone(context); own.set(key("XObject"), mine); page.node.set(key("Resources"), own);
}

/** Copies pages into another file by their address, so links between them still lead to the right page. Everything else in `source` is emptied first. */
export async function movePages(output: PDFDocument, source: PDFDocument, indices: number[]) {
  await source.flush(); forgetOthers(source, new Set(indices)); const copier = PDFObjectCopier.for(source.context, output.context);
  return indices.map(i => { const ref = copier.copy(source.getPage(i).ref); return PDFPage.of(output.context.lookup(ref) as PDFPageLeaf, ref, output); });
}
