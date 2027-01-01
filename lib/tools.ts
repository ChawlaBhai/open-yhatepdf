/** Every tool on the site: the one list the pages, search, sitemap, llms.txt and the test script agree on. No icons and no engine in here, so it stays light. */
export type ToolCategory = "organize" | "convert" | "edit" | "security" | "create" | "utility";
export type Tool = { id: string; name: string; description: string; category: ToolCategory; keywords: string; takes: string; output: string; route: string };

export const categories: Record<ToolCategory, { label: string; line: string }> = {
  organize: { label: "Pages", line: "Put them in order, throw some out." },
  convert: { label: "Convert", line: "Get it out of PDF. Or into it, if you must." },
  edit: { label: "Mark it up", line: "Write on it like it's yours." },
  create: { label: "Make one", line: "Yes, on purpose." },
  security: { label: "Lock and hide", line: "For the parts nobody should read." },
  utility: { label: "Fix and dig", line: "Broken, blank, scanned or suspicious." },
};
export const categoryOrder: ToolCategory[] = ["organize", "convert", "edit", "create", "security", "utility"];

const PDF = ".pdf,application/pdf", PICTURE = "image/png,image/jpeg,image/webp";
const t = (id: string, name: string, description: string, category: ToolCategory, keywords: string, output = "PDF", takes = PDF): Tool => ({ id, name, description, category, keywords, takes, output, route: `/tools/${id}` });

export const tools: Tool[] = [
  t("merge", "Merge PDF", "Join PDFs into one and put the pages in any order first.", "organize", "combine join append mix staple together"),
  t("split", "Split PDF", "Pick pages by eye or by number. Get one PDF, or every page as its own file.", "organize", "separate range extract tear divide"),
  t("organize", "Organize pages", "See every page, then move, turn, copy or drop them.", "organize", "rearrange sort move reorder"),
  t("rotate", "Rotate PDF", "Turn sideways pages the right way up, all of them or just some.", "organize", "turn orientation sideways upside down"),
  t("delete-pages", "Delete pages", "Take pages out and keep the rest.", "organize", "remove discard"),
  t("extract-pages", "Extract pages", "Make a new PDF from only the pages you pick.", "organize", "select pull out"),
  t("reverse-pages", "Reverse pages", "Last page first. For scanners that feed backwards.", "organize", "backwards order flip"),
  t("duplicate-pages", "Duplicate pages", "Copy the pages you pick, right after the originals.", "organize", "copy repeat"),
  t("odd-pages", "Extract odd pages", "Keep pages 1, 3, 5 and so on.", "organize", "odd extract duplex"),
  t("even-pages", "Extract even pages", "Keep pages 2, 4, 6 and so on.", "organize", "even extract duplex"),
  t("crop", "Crop PDF", "Trim the same margin off the pages you pick.", "organize", "trim margin cut edges"),
  t("resize", "Resize pages", "Fit pages onto A4, Letter or A5 paper.", "organize", "paper size a4 letter a5 scale"),
  t("compress", "Compress PDF", "Make the file smaller by squashing its pictures. The text stays text.", "convert", "smaller reduce mb size shrink crush email big large heavy huge"),
  t("pdf-to-jpg", "PDF to JPG", "Save pages as JPG pictures.", "convert", "jpeg image photo picture", "JPG"),
  t("pdf-to-png", "PDF to PNG", "Save pages as sharp PNG pictures.", "convert", "image picture", "PNG"),
  t("pdf-to-webp", "PDF to WebP", "Save pages as small WebP pictures.", "convert", "image picture web", "WebP"),
  t("pdf-to-zip", "PDF pages to ZIP", "Every page you pick as a PNG picture, in one ZIP.", "convert", "archive images pictures", "ZIP"),
  t("pdf-to-text", "PDF to text", "Pull the words out into a plain text file.", "convert", "txt extract words copy", "TXT"),
  t("pdf-to-markdown", "PDF to Markdown", "Pull the words out as Markdown, page by page.", "convert", "md notes", "Markdown"),
  t("pdf-to-html", "PDF to HTML", "Pull the words out as a simple web page.", "convert", "web markup", "HTML"),
  t("pdf-to-word", "PDF to Word", "Get the words into an editable DOCX. The layout and pictures stay behind.", "convert", "docx office edit", "DOCX"),
  t("word-to-pdf", "Word to PDF", "Turn a DOCX into a clean PDF: words, headings, lists and tables.", "convert", "docx office", "PDF", ".docx"),
  t("excel-to-pdf", "Excel to PDF", "Print the cells of an XLSX as neat tables. Charts and colours stay behind.", "convert", "xlsx sheets spreadsheet", "PDF", ".xlsx"),
  t("pdf-to-excel", "PDF to Excel", "Put the text of a PDF into XLSX rows, one sheet per page.", "convert", "xlsx tables spreadsheet", "XLSX"),
  t("powerpoint-to-pdf", "PowerPoint to PDF", "Turn the words of a PPTX into plain slides. The design stays behind.", "convert", "pptx slides text", "PDF", ".pptx"),
  t("pdf-to-powerpoint", "PDF to PowerPoint", "Put each page on a slide as a picture. It looks exact, but you can't edit the words.", "convert", "pptx slides", "PPTX"),
  t("html-to-pdf", "HTML to PDF", "Turn the words of an HTML file into a PDF. No scripts, pictures or styling.", "convert", "webpage website", "PDF", ".html,.htm"),
  t("markdown-to-pdf", "Markdown to PDF", "Headings, lists, tables and code from Markdown, set as a PDF.", "convert", "md notes readme", "PDF", ".md,.markdown,.txt"),
  t("csv-to-pdf", "CSV to PDF", "Turn a CSV into a printable table.", "convert", "spreadsheet table", "PDF", ".csv"),
  t("images-to-pdf", "Images to PDF", "Put JPG, PNG and WebP pictures into one PDF, in your order.", "create", "jpg png photo picture to pdf", "PDF", PICTURE),
  t("create-pdf", "Create PDF", "Write something and save it as a PDF.", "create", "blank write text new", "PDF", ""),
  t("scan-to-pdf", "Scan to PDF", "Photograph paper with your phone, clean it up, save one PDF.", "create", "camera phone retake scanner document", "PDF", "image/*"),
  t("page-numbers", "Add page numbers", "Number the pages, at the top or the bottom.", "edit", "number pagination"),
  t("watermark", "Watermark PDF", "Print a big pale word across the pages.", "edit", "stamp brand draft confidential"),
  t("headers-footers", "Headers and footers", "Add the same line to the top or bottom of every page.", "edit", "heading footer"),
  t("sign", "Sign PDF", "Type, draw or photograph your signature and put it exactly where it goes.", "edit", "signature autograph image background removal"),
  t("annotate", "Annotate PDF", "Stick a short note or a highlight on the pages you pick.", "edit", "highlight note comment markup"),
  t("edit-pdf", "Edit PDF", "Put text, pictures, signatures, highlights, boxes and black bars on any page.", "edit", "add text editor studio objects"),
  t("flatten", "Flatten PDF", "Turn form fields into plain ink, so nobody can change the answers.", "edit", "forms lock fields"),
  t("grayscale", "Grayscale PDF", "Take the colour out of the pages you pick.", "edit", "black and white monochrome"),
  t("invert", "Invert PDF", "Swap light and dark, for reading at night.", "edit", "dark mode night negative"),
  t("protect", "Protect PDF", "Lock a PDF with a password, AES-256.", "security", "password lock encrypt aes"),
  t("unlock", "Unlock PDF", "Take the password off, if you know it.", "security", "password decrypt remove restrictions"),
  t("redact", "Redact PDF", "Black out words so they are really gone, not just covered.", "security", "hide text black out blackout censor private secure"),
  t("metadata", "Inspect metadata", "See the author, dates and program names a PDF carries around.", "security", "privacy properties info", "On screen"),
  t("remove-metadata", "Remove metadata", "Wipe the author, title, dates and program names.", "security", "privacy clean author anonymous"),
  t("ocr", "Searchable PDF", "Read scanned pages in English or Hindi and make their words searchable.", "utility", "ocr scan recognize search text hindi"),
  t("compare", "Compare PDFs", "Find out what changed between two versions.", "utility", "diff changes versions", "HTML report"),
  t("repair", "Repair PDF", "Save what can still be read in a damaged PDF.", "utility", "fix broken recover corrupt damaged"),
  t("extract-images", "Extract images", "Get the pictures out of a PDF at full size.", "utility", "pictures photos", "ZIP of PNGs"),
  t("remove-blank-pages", "Remove blank pages", "Find the empty pages, check them, drop them.", "utility", "empty clean white"),
  t("studio", "PDF Studio", "Mix pages from several PDFs, write and draw on them, save once.", "utility", "edit viewer workspace sign annotate all in one"),
];
export const toolById = (id: string) => tools.find(tool => tool.id === id);
/** What people call a format, and the tools on either side of it: [out of PDF, into PDF]. The best answer comes first. */
const formats: [RegExp, string[], string[]][] = [
  [/^jpe?gs?$/, ["pdf-to-jpg"], ["images-to-pdf"]], [/^pngs?$/, ["pdf-to-png"], ["images-to-pdf"]], [/^webps?$/, ["pdf-to-webp"], ["images-to-pdf"]],
  [/^(image|img|picture|pic|photo)s?$/, ["pdf-to-jpg", "pdf-to-png", "pdf-to-webp", "extract-images"], ["images-to-pdf", "scan-to-pdf"]], [/^scans?$/, [], ["scan-to-pdf"]], [/^zips?$/, ["pdf-to-zip"], []],
  [/^(word|docx?)$/, ["pdf-to-word"], ["word-to-pdf"]], [/^(excel|xlsx?|spreadsheets?|sheets?)$/, ["pdf-to-excel"], ["excel-to-pdf", "csv-to-pdf"]], [/^(powerpoint|pptx?|slides?)$/, ["pdf-to-powerpoint"], ["powerpoint-to-pdf"]],
  [/^(html?|webpages?|web)$/, ["pdf-to-html"], ["html-to-pdf"]], [/^(markdown|md)$/, ["pdf-to-markdown"], ["markdown-to-pdf"]], [/^csv$/, ["pdf-to-excel"], ["csv-to-pdf"]], [/^txt$/, ["pdf-to-text"], ["markdown-to-pdf", "create-pdf"]], [/^(text|words?)$/, ["pdf-to-text"], ["create-pdf", "markdown-to-pdf"]],
];
const filler = /^(how|to|do|can|i|you|please|want|need|convert|converter|change|turn|make|create|save|export|get|a|an|my|the|of|this|file|files|document|documents|format|online|free)$/;
/** "jpg to pdf" and "pdf to jpg" are the same words and opposite jobs. Gives the tools for the way round that was typed, or null when it isn't that kind of question ("add text to pdf"). */
export function aimed(query: string): string[] | null {
  const words = query.toLowerCase().replace(/\b([a-z]+)2([a-z]+)\b/g, "$1 to $2").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().split(" "), turn = words.findLastIndex((w, i) => i > 0 && /^(to|2|into|as|from)$/.test(w)); if (turn < 0) return null;
  const sides = [words.slice(0, turn), words.slice(turn + 1)].map(side => side.filter(w => !filler.test(w))), [from, to] = words[turn] === "from" ? sides.reverse() : sides; if (!from.length) return null;
  const isPdf = (w: string) => /^pdfs?$/.test(w), known = (w: string) => formats.filter(([is]) => is.test(w)); if (!from.some(isPdf) && (!to.length || /^pd?$/.test(to.join(" ")))) to.splice(0, 1, "pdf"); // still typing, and here it can only become one thing
  if (from.some(isPdf) === to.some(isPdf) || [...from, ...to].some(w => !isPdf(w) && !known(w).length)) return null;
  const out = from.some(isPdf); return [...new Set((out ? to : from).flatMap(known).flatMap(([, away, into]) => out ? away : into))];
}
export const findTools = (query: string) => { const exact = aimed(query); if (exact) return exact.map(id => toolById(id)!); const all = query.toLowerCase().trim().split(/\s+/).filter(Boolean), told = all.filter(w => !/^(too|my|a|an|the|pdfs?|to|is|how|make|i|it|into|of|from|do|want)$/.test(w)), words = told.length ? told : all; if (!words.length) return tools; return tools.map(tool => ({ tool, score: words.reduce((sum, w) => { const n = tool.name.toLowerCase(), k = `${tool.keywords} ${tool.id}`.toLowerCase(); return sum + (n.startsWith(w) ? 5 : n.includes(w) ? 4 : k.split(" ").some(x => x.startsWith(w)) ? 3 : tool.description.toLowerCase().includes(w) ? 1 : -4); }, 0) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score).map(x => x.tool); };
