/** Sample files for scripts/test-tools.mjs. Everything in them is made up. node scripts/test-fixtures.mjs <folder> */
import { PDFDocument, PDFHexString, PDFName, StandardFonts, rgb, degrees } from "pdf-lib";
import { mkdirSync } from "node:fs";
import { writeFile, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { createCanvas } from "@napi-rs/canvas";
import { Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow } from "docx";
import ExcelJS from "exceljs";
import PptxGenJS from "pptxgenjs";

const folder = process.argv[2] || ".test-files";
mkdirSync(folder, { recursive: true });
const save = (name, data) => writeFile(`${folder}/${name}`, data);

async function plain(name, pages, color, size = [450, 600]) {
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < pages; i++) { const p = pdf.addPage(size); p.drawRectangle({ x: 25, y: 25, width: size[0] - 50, height: size[1] - 50, borderColor: color, borderWidth: 3 }); p.drawText(`${name.toUpperCase()} PAGE ${i + 1}`, { x: 48, y: size[1] - 100, size: 25, font, color }); p.drawText(`Line one of page ${i + 1}`, { x: 48, y: size[1] - 150, size: 12, font }); p.drawText(`Second line secret-${i + 1}`, { x: 48, y: size[1] - 170, size: 12, font }); }
  pdf.setTitle(`${name} title`); pdf.setAuthor("Ada Example"); pdf.setCreator("fixture maker");
  await save(`${name}.pdf`, await pdf.save()); return pdf;
}
await plain("alpha", 3, rgb(.1, .35, .65)); await plain("beta", 2, rgb(.65, .2, .1)); await plain("five", 5, rgb(.2, .5, .3));

{ // a changed copy of alpha, for compare
  const pdf = await PDFDocument.load(await readFile(`${folder}/alpha.pdf`)); pdf.getPage(1).drawText("EXTRA WORDS", { x: 60, y: 200, size: 20 }); await save("alpha-changed.pdf", await pdf.save()); }
{ // pages stored sideways, with an off-centre crop box, the way scanners and phones save them
  const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const angle of [90, 180, 270]) { const p = pdf.addPage([600, 450]); p.drawText(`STORED AT ${angle}`, { x: 60, y: 220, size: 28, font }); p.setRotation(degrees(angle)); }
  const c = pdf.addPage([600, 800]); c.setCropBox(100, 100, 400, 600); c.drawText("CROPPED ALREADY", { x: 130, y: 600, size: 24, font }); c.drawRectangle({ x: 101, y: 101, width: 398, height: 598, borderWidth: 2, borderColor: rgb(1, 0, 0) });
  await save("sideways.pdf", await pdf.save()); }

const photo = createCanvas(1600, 1200); { const x = photo.getContext("2d"); const g = x.createLinearGradient(0, 0, 1600, 1200); g.addColorStop(0, "#1b6"); g.addColorStop(.5, "#fc6"); g.addColorStop(1, "#93f"); x.fillStyle = g; x.fillRect(0, 0, 1600, 1200); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() * 255 | 0},${r() * 255 | 0},${r() * 255 | 0},.35)`; x.beginPath(); x.arc(r() * 1600, r() * 1200, r() * 26, 0, 7); x.fill(); } }
const photoJpg = photo.toBuffer("image/jpeg", 96);
{ const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const j = await pdf.embedJpg(photoJpg), n = await pdf.embedPng(photo.toBuffer("image/png"));
  for (const im of [j, n]) { const p = pdf.addPage([595, 842]); p.drawText("Selectable caption under a heavy photo", { x: 40, y: 780, size: 16, font }); p.drawImage(im, { x: 40, y: 330, width: 515, height: 386 }); }
  await save("photos.pdf", await pdf.save()); }
{ const pdf = await PDFDocument.create(); const p = pdf.addPage([450, 600]); p.drawText("Form flattening test", { x: 45, y: 535, size: 20 }); const f = pdf.getForm().createTextField("sample-name"); f.setText("Ada Lovelace"); f.addToPage(p, { x: 45, y: 450, width: 250, height: 35 }); const c = pdf.getForm().createCheckBox("agree"); c.addToPage(p, { x: 45, y: 400, width: 20, height: 20 }); c.check(); await save("form.pdf", await pdf.save()); }
{ const pdf = await PDFDocument.create(); pdf.addPage([450, 600]).drawText("Keep this page", { x: 45, y: 500, size: 20 }); pdf.addPage([450, 600]); pdf.addPage([450, 600]).drawText("Keep the final page", { x: 45, y: 500, size: 20 }); await save("blank.pdf", await pdf.save()); }
{ // a scan: words that are only pixels
  const c = createCanvas(1240, 1754), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 1240, 1754); x.fillStyle = "#111"; x.font = "44px Helvetica"; ["The stapler was here first.", "Invoice number 4821", "Pay nobody by Friday."].forEach((t, i) => x.fillText(t, 140, 300 + i * 120)); const b = c.toBuffer("image/png"); await save("scan.png", b); const pdf = await PDFDocument.create(); pdf.addPage([595, 842]).drawImage(await pdf.embedPng(b), { x: 0, y: 0, width: 595, height: 842 }); await save("scan.pdf", await pdf.save()); }
{ // a scan in Hindi, with one English line under it. The font is one that macOS and most Linux systems have.
  const c = createCanvas(1240, 1754), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 1240, 1754); x.fillStyle = "#111"; x.font = '48px "Kohinoor Devanagari","Noto Sans Devanagari","Lohit Devanagari",Mangal'; ["नमस्ते भारत", "यह किराये की रसीद है", "कुल राशि 4821 रुपये"].forEach((t, i) => x.fillText(t, 140, 300 + i * 130)); x.font = "44px Helvetica"; x.fillText("Paid in full, thank you.", 140, 300 + 3 * 130);
  const pdf = await PDFDocument.create(); pdf.addPage([595, 842]).drawImage(await pdf.embedPng(c.toBuffer("image/png")), { x: 0, y: 0, width: 595, height: 842 }); await save("scan-hindi.pdf", await pdf.save()); }
{ const pdf = await PDFDocument.create(); const font = await pdf.embedFont(StandardFonts.Helvetica); const p = pdf.addPage([595, 842]); [["Name", "City", "Amount"], ["Ada", "London", "42"], ["Grace", "New York", "86"]].forEach((r, i) => r.forEach((t, j) => p.drawText(t, { x: 60 + j * 160, y: 760 - i * 24, size: 12, font }))); await save("table.pdf", await pdf.save()); }

for (const [n, t, col] of [["first", "FIRST", "#4389d1"], ["second", "SECOND", "#dc734a"]]) { const c = createCanvas(400, 500), x = c.getContext("2d"); x.fillStyle = col; x.fillRect(0, 0, 400, 500); x.fillStyle = "#fff"; x.font = "bold 50px sans-serif"; x.fillText(t, 80, 250); await save(`${n}.${n === "first" ? "png" : "jpg"}`, c.toBuffer(n === "first" ? "image/png" : "image/jpeg")); await save(`${n}.webp`, c.toBuffer("image/webp")); }
{ // a phone photo: stored lying down, with the note that says "turn me" (EXIF orientation 6)
  const c = createCanvas(800, 600), x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 800, 600); x.fillStyle = "#c00"; x.fillRect(0, 0, 120, 600); const j = c.toBuffer("image/jpeg"); const tiff = Buffer.from([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]); const body = Buffer.concat([Buffer.from("Exif\0\0"), tiff]); await save("phone.jpg", Buffer.concat([j.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, body.length + 2]), body, j.subarray(2)])); }

await save("word.docx", await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph({ text: "Quarterly moaning", heading: HeadingLevel.HEADING_1 }), new Paragraph("A second paragraph for checking reflow. नमस्ते"), new Table({ rows: [["Name", "Value"], ["Ada", "42"]].map(r => new TableRow({ children: r.map(t => new TableCell({ children: [new Paragraph(t)] })) })) })] }] })));
{ const w = new ExcelJS.Workbook(), s = w.addWorksheet("Example data"); [["Name", "Value"], ["Ada", 42], ["Grace", 86], ["नाम", "₹500"]].forEach(r => s.addRow(r)); await save("sheet.xlsx", Buffer.from(await w.xlsx.writeBuffer())); }
{ const p = new PptxGenJS(); for (const t of ["Slide about staples", "Slide about regret"]) p.addSlide().addText(t, { x: 1, y: 1, w: 8, h: 1, fontSize: 30 }); await save("slides.pptx", Buffer.from(await p.write({ outputType: "nodebuffer" }))); }
await save("notes.md", "# Big heading\n\nSome **bold** words, and 500 rupees written as ₹500.\n\n- first point\n- second point\n\n1. numbered\n\nनमस्ते दुनिया\n");
await save("table.csv", 'Name,Role,Note\nAda,Engineer,"likes, commas"\nGrace,Admiral,₹500\n');
await save("page.html", "<h1>Heading here</h1><p>Paragraph with <b>bold</b>.</p><script>alert(1)</script><ul><li>one</li><li>two</li></ul>"
  // things that try to run or to load when the page is shown
  + "<img src=x onerror=ran=1><p onmouseover=ran=1 style=\"background:url(/x)\">hover</p><svg><style><img src=x onerror=ran=1></style></svg><math><mtext><table><mglyph><style><img src=x onerror=ran=1></style></mglyph></table></mtext></math>"
  + "<noscript><p title=\"</noscript><img src=x onerror=ran=1>\"></noscript><xmp><img src=x onerror=ran=1></xmp><p>&lt;img src=x onerror=ran=1&gt;</p><a href=\"javascript:ran=1\">link</a><iframe srcdoc=\"<script>parent.ran=1</script>\"></iframe>");

await save("long.csv", "Name,Amount\n" + Array.from({ length: 90 }, (_, i) => `Row ${i + 1},${i * 10}`).join("\n"));
{ const w = new ExcelJS.Workbook(), s = w.addWorksheet("Long"); s.addRow(["Name", "Amount", "Share"]); for (let i = 1; i <= 90; i++) { const r = s.addRow([`Row ${i}`, i * 1000 * 1.18, .18]); r.getCell(2).numFmt = "#,##0.00"; r.getCell(3).numFmt = "0%"; } await save("long.xlsx", Buffer.from(await w.xlsx.writeBuffer())); }
{ // pages that hold on to each other: a link back to page 1, and one form spread over both pages
  const pdf = await PDFDocument.create(), a = pdf.addPage([450, 600]), b = pdf.addPage([450, 600]); a.drawText("HIDDENWORD", { x: 45, y: 500, size: 20 }); b.drawText("Page to keep", { x: 45, y: 500, size: 20 });
  b.node.addAnnot(pdf.context.register(pdf.context.obj({ Type: "Annot", Subtype: "Link", Rect: [45, 40, 145, 60], Dest: [a.ref, PDFName.of("Fit")] })));
  const f = pdf.getForm(), one = f.createTextField("person.secret"), two = f.createTextField("person.name"); one.setText("HIDDENANSWER"); one.addToPage(a, { x: 45, y: 400, width: 200, height: 25 }); two.setText("Ada"); two.addToPage(b, { x: 45, y: 400, width: 200, height: 25 }); await save("linked.pdf", await pdf.save());
  // the same form with an answer in Hindi and no drawing of it, the way some programs fill forms in
  two.acroField.dict.set(PDFName.of("V"), PDFHexString.fromText("आशा कुमारी")); for (const w of two.acroField.getWidgets()) w.dict.delete(PDFName.of("AP")); await save("answers.pdf", await pdf.save({ updateFieldAppearances: false })); }

{ // a download that stopped just before the end: the index is gone, the pages are there
  const old = await (await PDFDocument.load(await readFile(`${folder}/alpha.pdf`))).save({ useObjectStreams: false }); await save("broken.pdf", old.subarray(0, Buffer.from(old).lastIndexOf("xref") - 4)); }
{ // more ways to break a file: four pages, saved the old way and the way most programs do it now
  const pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.HelveticaBold); for (let i = 1; i <= 4; i++) pdf.addPage([450, 600]).drawText(`KEPT PAGE ${i}`, { x: 50, y: 500, size: 24, font });
  const old = Buffer.from(await pdf.save({ useObjectStreams: false })), now = Buffer.from(await pdf.save()), index = s => s.toString("latin1").lastIndexOf("startxref"), junk = Buffer.from("HTTP/1.1 200 OK\r\nContent-Type: application/pdf\r\n\r\n");
  for (const [kind, file] of [["old", old], ["now", now]]) { await save(`cut-${kind}.pdf`, file.subarray(0, file.length * .97 | 0)); await save(`junk-first-${kind}.pdf`, Buffer.concat([junk, file])); await save(`bad-index-${kind}.pdf`, Buffer.concat([file.subarray(0, index(file)), Buffer.from("startxref\n999999\n%%EOF\n")])); }
  await save("cut-half.pdf", old.subarray(0, old.length * .6 | 0));
  // the list of pages survived, everything on them did not
  const bare = Buffer.from("%PDF-1.4\n1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n2 0 obj\n<</Type/Pages/Count 2/Kids[3 0 R 4 0 R]>>\nendobj\n3 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 450 600]/Contents 5 0 R>>\nendobj\n4 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 450 600]/Contents 6 0 R>>\nendobj\n");
  await save("gutted.pdf", Buffer.concat([bare, Buffer.from("5 0 obj\n<</Length 900>>\nstr")]));
  await save("one-left.pdf", Buffer.concat([bare, Buffer.from("5 0 obj\n<</Length 28>>\nstream\n1 0 0 rg 50 50 200 200 re f\nendstream\nendobj\n6 0 obj\n<</Length 900>>\nstr")])); await save("not-a-pdf.pdf", "this is a text file with the wrong name"); }
const q = (...a) => execFileSync("qpdf", a);
q("--encrypt", "letmein", "boss99", "256", "--", `${folder}/alpha.pdf`, `${folder}/locked.pdf`);
q("--encrypt", "", "boss99", "256", "--modify=all", "--extract=y", "--", `${folder}/alpha.pdf`, `${folder}/opens-freely.pdf`);
q("--encrypt", "", "boss99", "256", "--modify=none", "--extract=n", "--", `${folder}/alpha.pdf`, `${folder}/no-changes.pdf`);
console.log("made", folder);
