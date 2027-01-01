/** Checks what the search box answers. node scripts/test-search.mjs */
import { readFileSync } from "node:fs";
import ts from "typescript";
const code = ts.transpileModule(readFileSync(new URL("../lib/tools.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } }).outputText;
const { findTools, tools } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

const pairs = [ // format, out of PDF, into PDF
  ["jpg", "pdf-to-jpg", "images-to-pdf"], ["jpeg", "pdf-to-jpg", "images-to-pdf"], ["png", "pdf-to-png", "images-to-pdf"], ["webp", "pdf-to-webp", "images-to-pdf"], ["image", "pdf-to-jpg", "images-to-pdf"], ["photos", "pdf-to-jpg", "images-to-pdf"],
  ["word", "pdf-to-word", "word-to-pdf"], ["docx", "pdf-to-word", "word-to-pdf"], ["excel", "pdf-to-excel", "excel-to-pdf"], ["xlsx", "pdf-to-excel", "excel-to-pdf"], ["powerpoint", "pdf-to-powerpoint", "powerpoint-to-pdf"], ["ppt", "pdf-to-powerpoint", "powerpoint-to-pdf"],
  ["html", "pdf-to-html", "html-to-pdf"], ["markdown", "pdf-to-markdown", "markdown-to-pdf"], ["md", "pdf-to-markdown", "markdown-to-pdf"], ["csv", "pdf-to-excel", "csv-to-pdf"], ["text", "pdf-to-text", "create-pdf"], ["txt", "pdf-to-text", "markdown-to-pdf"], ["zip", "pdf-to-zip", undefined],
];
const wanted = pairs.flatMap(([word, out, into]) => [[`pdf to ${word}`, out], [`${word} to pdf`, into], [`PDF2${word}`, out], [`${word}2pdf`, into], [`how to convert ${word} into a pdf`, into], [`convert pdf files to ${word}`, out], [`${word} from pdf`, out], [`pdf from ${word}`, into], [`${word} to`, into]]);
wanted.push(["scan to pdf", "scan-to-pdf"], ["join", "merge"], ["too big", "compress"], ["password", "protect"], ["jpg", "pdf-to-jpg"], ["merge pdf", "merge"], ["black out", "redact"], ["sign", "sign"]);
for (const tool of tools) wanted.push([tool.name, tool.id]);
let bad = 0; for (const [query, id] of wanted) { const got = findTools(query)[0]?.id; if (got !== id) { bad++; console.log(`FAIL "${query}" gives ${got}, wanted ${id}`); } }
// These have "to pdf" in them and are not about converting.
for (const query of ["add text to pdf", "add page numbers to pdf"]) { const got = findTools(query)[0]?.id; console.log(`     "${query}" gives ${got}`); if (["create-pdf", "images-to-pdf"].includes(got)) { bad++; console.log("FAIL that is a converter"); } }
console.log(`${wanted.length + 2} searches, ${bad} wrong`); process.exit(bad ? 1 : 0);
