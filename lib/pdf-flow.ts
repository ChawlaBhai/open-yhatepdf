import { PDFDocument, type PDFPage, rgb } from "pdf-lib";
import { Ink, type TextStyle } from "@/lib/pdf-ink";

/** Turns headings, paragraphs, lists and tables into pages. Used by every "something to PDF" tool, so they all read alike. */
export type Run = { text: string; bold?: boolean; italic?: boolean; code?: boolean };
export type Block =
  | { kind: "heading"; level: number; runs: Run[] } | { kind: "text"; runs: Run[] } | { kind: "item"; mark: string; depth: number; runs: Run[] }
  | { kind: "quote"; runs: Run[] } | { kind: "code"; text: string } | { kind: "rule" } | { kind: "space" } | { kind: "page" } | { kind: "table"; rows: string[][] };

const DARK = rgb(.08, .08, .1), SOFT = rgb(.42, .42, .46), LINE = rgb(.72, .72, .76);
const styleOf = (r: Run): TextStyle => r.code ? "mono" : r.bold && r.italic ? "bolditalic" : r.bold ? "bold" : r.italic ? "italic" : "regular";

export async function flowToPdf(blocks: Block[], o: { size?: [number, number]; margin?: number; text?: number } = {}) {
  const [W, H] = o.size ?? [595, 842], M = o.margin ?? 50, base = o.text ?? 11; const width = W - M * 2;
  const pdf = await PDFDocument.create(), ink = await Ink.for(pdf, "regular", "bold", "italic", "bolditalic", "mono");
  let page: PDFPage = pdf.addPage([W, H]), y = H - M;
  const turn = () => { page = pdf.addPage([W, H]); y = H - M; };
  const room = (need: number) => { if (y - need < M) turn(); };

  async function words(runs: Run[], size: number, left = 0, color = DARK, bold = false) {
    const parts = runs.flatMap(run => run.text.split(/(\s+)/).filter(Boolean).map(text => ({ text, style: styleOf(bold ? { ...run, bold: true } : run) })));
    let line: { text: string; style: TextStyle; w: number }[] = [], used = 0; const max = width - left, high = size * 1.42;
    const put = async () => { while (line.length && !line.at(-1)!.text.trim()) line.pop(); room(high); y -= high; let x = M + left; const joined: typeof line = []; for (const p of line) { const last = joined.at(-1); if (last && last.style === p.style) { last.text += p.text; last.w += p.w; } else joined.push({ ...p }); } for (const p of joined) { await ink.text(page, p.text, { x, y: y + size * .3, size, style: p.style, color }); x += p.w; } line = []; used = 0; };
    for (const part of parts) {
      if (!part.text.trim()) { if (part.text.includes("\n")) await put(); else if (line.length) { const w = ink.width(" ", size, part.style); line.push({ text: " ", style: part.style, w }); used += w; } continue; }
      for (const text of ink.wrap(part.text, size, max, part.style)) { const w = ink.width(text, size, part.style); if (used + w > max && line.length) await put(); line.push({ text, style: part.style, w }); used += w; }
    }
    if (line.length) await put();
  }

  async function table(rows: string[][]) {
    const columns = Math.max(...rows.map(r => r.length)); if (!columns) return; const size = columns > 10 ? 6.5 : columns > 6 ? 8 : 9.5, pad = columns > 10 ? 3 : 5;
    const want = Array.from({ length: columns }, (_, c) => Math.min(width * .6, Math.max(24, ...rows.slice(0, 200).map((r, i) => ink.width((r[c] ?? "").slice(0, 60), size, i ? "regular" : "bold") + pad * 2))));
    const total = want.reduce((a, b) => a + b, 0); const floor = Math.min(width / columns, 34); let wide = want.map(w => w * width / total);
    if (total > width) { wide = wide.map(w => Math.max(floor, w)); const over = wide.reduce((a, b) => a + b, 0) - width; const big = wide.reduce((a, w) => a + (w > floor ? w - floor : 0), 0) || 1; wide = wide.map(w => w > floor ? w - over * (w - floor) / big : w); }
    const drawRow = async (row: string[], head: boolean, odd: boolean) => {
      const cells = wide.map((w, c) => ink.wrap((row[c] ?? "").trim(), size, w - pad * 2, head ? "bold" : "regular")); let from = 0; const tall = Math.max(...cells.map(c => c.length));
      while (from < tall) { // a very tall row may run over several pages
        const fits = Math.floor((y - M - pad * 2) / (size * 1.3)); if (fits < Math.min(tall - from, 3) && y < H - M) { turn(); if (!head) await drawRow(rows[0], true, false); continue; }
        const n = Math.min(tall - from, Math.max(1, fits)), high = n * size * 1.3 + pad * 2; page.drawRectangle({ x: M, y: y - high, width, height: high, color: head ? rgb(.9, .91, .93) : odd ? rgb(.975, .975, .98) : rgb(1, 1, 1), borderColor: LINE, borderWidth: .5 });
        let x = M; for (const [c, w] of wide.entries()) { if (c) page.drawLine({ start: { x, y }, end: { x, y: y - high }, thickness: .5, color: LINE }); for (const [i, t] of cells[c].slice(from, from + n).entries()) await ink.text(page, t, { x: x + pad, y: y - pad - size * (.95 + i * 1.3), size, style: head ? "bold" : "regular" }); x += w; }
        y -= high; from += n;
      }
    };
    for (const [i, row] of rows.entries()) await drawRow(row, i === 0, i % 2 === 1);
    y -= base;
  }

  for (const b of blocks) {
    if (b.kind === "heading") { const size = base * [2.1, 1.65, 1.35, 1.18, 1.08, 1][Math.min(5, b.level - 1)]; if (y < H - M) y -= size * .7; room(size * 3.2); await words(b.runs, size, 0, DARK, true); y -= size * .3; }
    else if (b.kind === "text") { await words(b.runs, base); y -= base * .6; }
    else if (b.kind === "item") { const left = 16 + b.depth * 16; room(base * 1.5); const at = y, on = page; await words(b.runs, base, left); const sameLine = on === page ? at : H - M; await ink.text(on === page ? page : pdf.getPages().at(-1)!, b.mark, { x: M + left - 14, y: sameLine - base * 1.12, size: base }); y -= base * .22; }
    else if (b.kind === "quote") { const from = y, on = page; await words(b.runs, base, 14, SOFT); if (on === page) page.drawLine({ start: { x: M + 4, y: from - 3 }, end: { x: M + 4, y }, thickness: 2, color: LINE }); y -= base * .6; }
    else if (b.kind === "code") { for (const raw of b.text.split("\n")) for (const line of ink.wrap(raw.replace(/\t/g, "  ").replace(/^ +/, m => "\u00a0".repeat(m.length)), base * .9, width, "mono")) { room(base * 1.3); y -= base * 1.3; await ink.text(page, line, { x: M, y: y + base * .3, size: base * .9, style: "mono" }); } y -= base * .7; }
    else if (b.kind === "rule") { room(base * 2); y -= base; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: .8, color: LINE }); y -= base; }
    else if (b.kind === "space") y -= base * .9;
    else if (b.kind === "page") { if (y < H - M) turn(); }
    else await table(b.rows);
  }
  return { pdf, drew: ink.drew };
}

function inline(text: string): Run[] {
  const runs: Run[] = []; const rule = /(\*\*\*|___)(.+?)\1|(\*\*|__)(.+?)\3|(?<![\w*])([*_])(?!\s)(.+?)(?<!\s)\5(?!\w)|`([^`]+)`|!\[([^\]]*)\]\([^)]*\)|\[([^\]]+)\]\(([^)]*)\)/g; let at = 0;
  for (const m of text.matchAll(rule)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index) });
    if (m[2]) runs.push({ text: m[2], bold: true, italic: true }); else if (m[4]) runs.push({ text: m[4], bold: true }); else if (m[6]) runs.push({ text: m[6], italic: true }); else if (m[7]) runs.push({ text: m[7], code: true }); else if (m[9]) runs.push({ text: m[9] === m[10] || !m[10] ? m[9] : `${m[9]} (${m[10]})` }); else if (m[8]) runs.push({ text: `[picture: ${m[8]}]`, italic: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at) }); return runs;
}
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|").replace(/\*\*|`/g, ""));
export function markdownBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n"), out: Block[] = []; let para: string[] = [];
  const flush = () => { if (para.length) out.push({ kind: "text", runs: inline(para.join(" ")) }); para = []; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]; let m: RegExpExecArray | null;
    if (/^\s*(```|~~~)/.test(line)) { flush(); const code: string[] = []; while (++i < lines.length && !/^\s*(```|~~~)/.test(lines[i])) code.push(lines[i]); out.push({ kind: "code", text: code.join("\n") }); }
    else if (!line.trim()) flush();
    else if ((m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line))) { flush(); out.push({ kind: "heading", level: m[1].length, runs: inline(m[2]) }); }
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push({ kind: "rule" }); }
    else if (line.includes("|") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] ?? "") && lines[i + 1].includes("-")) { flush(); const rows = [cells(line)]; i++; while (lines[i + 1]?.includes("|")) rows.push(cells(lines[++i])); out.push({ kind: "table", rows }); }
    else if ((m = /^(\s*)[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/.exec(line))) { flush(); out.push({ kind: "item", mark: m[2] ? (m[2] === " " ? "o" : "x") : "\u2022", depth: Math.min(4, m[1].replace(/\t/g, "  ").length >> 1), runs: inline(m[3]) }); }
    else if ((m = /^(\s*)(\d+[.)])\s+(.+)$/.exec(line))) { flush(); out.push({ kind: "item", mark: m[2], depth: Math.min(4, m[1].length >> 1), runs: inline(m[3]) }); }
    else if ((m = /^\s*>\s?(.*)$/.exec(line))) { flush(); const quote = [m[1]]; while (/^\s*>/.test(lines[i + 1] ?? "")) quote.push(lines[++i].replace(/^\s*>\s?/, "")); out.push({ kind: "quote", runs: inline(quote.join(" ")) }); }
    else para.push(line.trim());
  }
  flush(); return out;
}

/** Takes markup that safeHtmlMarkup() has already cleaned. */
export function htmlBlocks(markup: string): Block[] {
  const out: Block[] = []; let runs: Run[] = []; const body = new DOMParser().parseFromString(markup, "text/html").body;
  const flush = (make: (runs: Run[]) => Block = r => ({ kind: "text", runs: r })) => { if (runs.some(r => r.text.trim())) out.push(make(runs)); runs = []; };
  const walk = (node: Node, look: Omit<Run, "text">, list: { ordered: boolean; n: number; depth: number } | null) => {
    if (node.nodeType === Node.TEXT_NODE) { const text = (node.textContent ?? "").replace(/\s+/g, " "); if (text !== " " || runs.length) runs.push({ ...look, text }); return; }
    if (!(node instanceof HTMLElement)) return; const tag = node.tagName.toLowerCase(), inside = (l = look, li = list) => node.childNodes.forEach(c => walk(c, l, li));
    if (/^h[1-6]$/.test(tag)) { flush(); inside(); flush(r => ({ kind: "heading", level: +tag[1], runs: r })); }
    else if (tag === "br") runs.push({ ...look, text: "\n" });
    else if (tag === "hr") { flush(); out.push({ kind: "rule" }); }
    else if (tag === "strong" || tag === "b") inside({ ...look, bold: true }); else if (tag === "em" || tag === "i") inside({ ...look, italic: true }); else if (tag === "code") inside({ ...look, code: true });
    else if (tag === "pre") { flush(); out.push({ kind: "code", text: node.textContent ?? "" }); }
    else if (tag === "blockquote") { flush(); inside(); flush(r => ({ kind: "quote", runs: r })); }
    else if (tag === "ul" || tag === "ol") { flush(list ? r => ({ kind: "item", mark: list.ordered ? `${list.n}.` : "\u2022", depth: list.depth, runs: r }) : undefined); const own = { ordered: tag === "ol", n: 0, depth: list ? list.depth + 1 : 0 }; node.childNodes.forEach(c => walk(c, look, own)); out.push({ kind: "space" }); }
    else if (tag === "li") { const l = list ?? { ordered: false, n: 0, depth: 0 }; l.n++; const n = l.n; inside(look, { ...l, n }); flush(r => ({ kind: "item", mark: l.ordered ? `${n}.` : "\u2022", depth: l.depth, runs: r })); }
    else if (tag === "table") { flush(); const rows = [...node.querySelectorAll("tr")].map(tr => [...tr.children].map(c => (c.textContent ?? "").replace(/\s+/g, " ").trim())).filter(r => r.length); if (rows.length) out.push({ kind: "table", rows }); }
    else if (tag === "p" || tag === "div") { if (list) { inside(); if (runs.length) runs.push({ text: " " }); } else { flush(); inside(); flush(); } }
    else inside();
  };
  body.childNodes.forEach(n => walk(n, {}, null)); flush(); return out;
}
