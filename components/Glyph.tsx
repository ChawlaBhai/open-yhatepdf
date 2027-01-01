/** One small drawing per tool: a sheet of paper and what is about to happen to it. */
const sheet = (x = 13, y = 7, w = 22, h = 33) => `<path class="p" d="M${x} ${y}h${w - 6}l6 6v${h - 6}h-${w}z"/><path class="l" d="M${x + w - 6} ${y}v6h6"/>`;
const page = (x: number, y: number, w = 14, h = 19) => `<path class="p" d="M${x} ${y}h${w}v${h}h-${w}z"/>`;
const lines = (x: number, y: number, w: number, n = 3, gap = 5) => Array.from({ length: n }, (_, i) => `<path class="l" d="M${x} ${y + i * gap}h${i === n - 1 ? w * .6 : w}"/>`).join("");
const word = (s: string, y = 30, size = 9) => `<text x="24" y="${y}" text-anchor="middle" font-size="${size}">${s}</text>`;
const arrow = (d: string) => `<path class="r" d="${d}"/>`;
const tag = (s: string) => `<path class="y" d="M8 24h32v13H8z"/>${word(s, 34, s.length > 4 ? 8 : 10)}`;
const pic = `<path class="g" d="M17 18h14v11H17z"/><path class="p" d="m17 29 5-6 4 4 2-2 3 4z"/>`;

const drawings: Record<string, string> = {
  merge: page(7, 8, 17, 24) + page(22, 15, 17, 24) + `<path class="k3" d="M20 20h9"/><path class="k2" d="M20 20v3M29 20v3"/>`,
  split: `<path class="p" d="M12 6h24v14l-4 3-4-3-4 3-4-3-4 3-4-3z"/><path class="p" d="M12 28l4 3 4-3 4 3 4-3 4 3 4-3v14H12z"/>${lines(17, 12, 14, 1)}${lines(17, 36, 14, 1)}`,
  organize: page(6, 7) + page(24, 7) + page(6, 27, 14, 15) + `<path class="y" d="M26 25h14v17H26z"/>` + arrow("M33 38V29M29 33l4-4 4 4"),
  rotate: `<g transform="rotate(14 24 26)">${sheet(14, 12, 20, 27)}</g>` + arrow("M9 17A17 17 0 0 1 35 8M35 3v6h-6"),
  "delete-pages": sheet() + arrow("M17 20l14 14M31 20 17 34"),
  "extract-pages": page(7, 7, 20, 28) + `<g transform="rotate(8 32 28)"><path class="y" d="M23 16h18v25H23z"/></g>` + lines(27, 25, 9, 3),
  "reverse-pages": page(7, 12, 14, 24) + page(27, 12, 14, 24) + word("2", 28, 11).replace('x="24"', 'x="14"') + word("1", 28, 11).replace('x="24"', 'x="34"') + arrow("M14 8c4-5 16-5 20 0M30 8h4V4"),
  "duplicate-pages": page(9, 6, 20, 28) + `<path class="y" d="M19 14h20v28H19z"/>` + lines(23, 22, 12),
  "odd-pages": page(5, 14, 11, 20) + page(19, 14, 11, 20).replace('"p"', '"f"') + page(33, 14, 11, 20) + word("1", 28).replace('x="24"', 'x="10.5"') + word("3", 28).replace('x="24"', 'x="38.5"'),
  "even-pages": page(5, 14, 11, 20).replace('"p"', '"f"') + page(19, 14, 11, 20) + page(33, 14, 11, 20).replace('"p"', '"f"') + word("2", 28),
  crop: `<path class="p" d="M15 14h19v22H15z"/><path class="k2" d="M10 14h24v28M15 7v29h26"/>`,
  resize: page(7, 6, 30, 36).replace('"p"', '"f"') + page(7, 18, 18, 24) + arrow("M27 16l8-8M29 8h6v6"),
  compress: `<path class="p" d="m14 17 9-3 11 4 2 9-7 7-11 1-6-8z"/><path class="l" d="m14 17 9 7 11-6M23 24l-5 11M23 24l13 3M23 14v10"/>` + arrow("M24 3v7M21 7l3 3 3-3M24 45v-7M21 41l3-3 3 3"),
  "pdf-to-jpg": sheet() + pic + tag("JPG").replace(/24h32v13/, "31h32v13").replace('y="34"', 'y="41"'), "pdf-to-png": sheet() + pic + tag("PNG").replace(/24h32v13/, "31h32v13").replace('y="34"', 'y="41"'), "pdf-to-webp": sheet() + pic + tag("WEBP").replace(/24h32v13/, "31h32v13").replace('y="34"', 'y="41"'),
  "pdf-to-zip": sheet() + `<path class="k2" d="M22 8h4M22 12h4M22 16h4M22 20h4"/><path class="y" d="M20 24h8v9h-8z"/>`,
  "pdf-to-text": sheet() + word("Aa", 31, 14), "pdf-to-markdown": sheet() + tag("# md"), "pdf-to-html": sheet() + tag("&lt;/&gt;"), "pdf-to-word": sheet() + tag("DOCX"), "pdf-to-excel": sheet() + tag("XLSX"), "pdf-to-powerpoint": sheet() + tag("PPTX"),
  "word-to-pdf": sheet() + lines(17, 18, 12, 2) + `<path class="b" d="M9 27h30v13H9z"/>` + word("DOCX", 37, 10).replace("<text", '<text class="w"'), "excel-to-pdf": sheet() + lines(17, 18, 12, 2) + `<path class="b" d="M9 27h30v13H9z"/>` + word("XLSX", 37, 10).replace("<text", '<text class="w"'), "powerpoint-to-pdf": sheet() + lines(17, 18, 12, 2) + `<path class="b" d="M9 27h30v13H9z"/>` + word("PPTX", 37, 10).replace("<text", '<text class="w"'), "html-to-pdf": sheet() + lines(17, 18, 12, 2) + `<path class="b" d="M9 27h30v13H9z"/>` + word("HTML", 37, 10).replace("<text", '<text class="w"'), "markdown-to-pdf": sheet() + lines(17, 18, 12, 2) + `<path class="b" d="M9 27h30v13H9z"/>` + word("# MD", 37, 10).replace("<text", '<text class="w"'),
  "csv-to-pdf": sheet() + `<path class="l" d="M17 19h14M17 25h14M17 31h14M17 19v17h14V19M24 19v17"/>`,
  "images-to-pdf": `<g transform="rotate(-9 18 20)"><path class="p" d="M6 10h20v18H6z"/><path class="g" d="M8 12h16v11H8z"/></g><g transform="rotate(7 30 28)"><path class="p" d="M19 18h21v19H19z"/><path class="y" d="M21 20h17v12H21z"/></g>`,
  "create-pdf": sheet() + `<path class="b" d="m22 32 13-17 4 3-13 17-6 3z"/>`, "scan-to-pdf": sheet(15, 13, 19, 27) + lines(19, 25, 10) + `<path class="k3" d="M7 15V7h8M33 7h8v8M41 33v8h-8M15 41H7v-8"/>`,
  "page-numbers": sheet() + lines(17, 18, 12, 2) + `<path class="y" d="M18 30h12v8H18z"/>` + word("1/3", 36.5, 7), watermark: sheet() + `<g transform="rotate(-50 24 26)">${word("DRAFT", 29, 9).replace("<text", '<text class="rt"')}</g>`, "headers-footers": sheet() + `<path class="y" d="M16 11h11v4H16zM16 33h16v4H16z"/>` + lines(17, 21, 13, 2),
  sign: sheet() + `<path class="l" d="M17 34h14"/><path class="bl" d="M15 31c4-9 7-11 7-6s-4 6-1 5 4-6 6-5-2 5 1 5 4-2 7-4"/>`, annotate: sheet() + `<path class="y" d="M15 18h17v5H15z"/>` + lines(17, 20.5, 13, 3), "edit-pdf": sheet() + word("T", 28, 15) + `<path class="k2" d="M17 14h14v18H17z" stroke-dasharray="2 2"/><path class="b" d="M29 30h4v4h-4z"/>`,
  flatten: `<path class="p" d="M6 30 16 18h26L32 30z"/><path class="l" d="M15 26h12M19 22h12"/>` + arrow("M24 4v9M20 9l4 4 4-4") + `<path class="k2" d="M6 36h26l10-12"/>`, grayscale: sheet() + `<path class="g" d="M13 24h22v16H13z"/>` + lines(17, 18, 12, 1), invert: sheet() + `<path class="kf" d="M13 40 35 13v27z"/>`,
  protect: sheet() + `<path class="y" d="M16 24h16v12H16z"/><path class="k2" d="M19 24v-4a5 5 0 0 1 10 0v4M24 29v3"/>`, unlock: sheet() + `<path class="y" d="M16 24h16v12H16z"/><path class="k2" d="M19 24v-5a5 5 0 0 1 9-3M24 29v3"/>`, redact: sheet() + `<path class="kf" d="M16 17h16v5H16zM16 27h10v5H16z"/>` + lines(17, 36, 13, 1),
  metadata: sheet() + `<circle class="y" cx="23" cy="25" r="8"/><path class="k3" d="m29 31 8 9"/>` + word("i", 29, 12).replace('x="24"', 'x="23"'), "remove-metadata": sheet() + `<circle class="k2" cx="20" cy="24" r="4" fill="none"/><circle class="k2" cx="30" cy="24" r="4" fill="none"/><path class="k3" d="M14 18h22M19 18l2-6h8l2 6"/>`,
  ocr: sheet() + `<path class="y" d="M15 21h18v8H15z"/>` + word("abc", 27.5, 9), compare: page(5, 10, 17, 26) + page(26, 10, 17, 26) + lines(8, 17, 11, 3) + `<path class="y" d="M28 19h13v5H28z"/>` + lines(29, 17, 11, 3), repair: sheet() + `<g transform="rotate(-24 24 25)"><path class="y" d="M10 21h28v8H10z"/><path class="l" d="M20 21v8M28 21v8"/></g>`, "extract-images": sheet(7, 6) + lines(11, 14, 12, 4) + `<g transform="rotate(7 31 30)"><path class="p" d="M20 20h21v19H20z"/><path class="g" d="M22 22h17v12H22z"/></g>`, "remove-blank-pages": page(7, 8, 18, 26) + lines(10, 14, 11) + `<g transform="rotate(10 32 28)"><path class="f" d="M23 15h18v26H23z"/></g>`,
  studio: sheet(6, 8, 22, 32) + lines(10, 18, 11) + `<path class="y" d="m22 34 14-18 5 4-14 18-7 3z"/><path class="kf" d="m22 34 5 4-7 3z"/>`,
};
export default function Glyph({ id, size = 48 }: { id: string; size?: number }) {
  return <svg className="glyph" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: drawings[id] ?? sheet() + lines(17, 20, 13) }} />;
}
