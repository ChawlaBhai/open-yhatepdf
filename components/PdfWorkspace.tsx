"use client";
/* eslint-disable @next/next/no-img-element -- previews are drawn in the browser */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import Done from "@/components/Done";
import Drop from "@/components/Drop";
import { explain, fetchReader, intoView, loadEngine, loadOffice, prepare, save, size, takeOver, warmUp } from "@/lib/engine";
import { safeHtmlMarkup } from "@/lib/safe-html";
import { toolById } from "@/lib/tools";
import { useLeaveGuard } from "@/lib/use-leave-guard";
import { useSorting } from "@/lib/use-sorting";
import type { CompressLevel, Made, PagePlanItem, PdfPageInfo } from "@/lib/pdf-types";

type Setup = { go: string; busy?: string; /** the board can be rearranged */ board?: boolean; /** pages can be picked: what for, and whether all start picked */ pick?: string; all?: boolean };
/** What each tool asks for. The button says what will happen. */
const setups: Record<string, Setup> = {
  merge: { go: "Merge", busy: "Stapling", board: true }, split: { go: "Split", busy: "Tearing", pick: "Tap the pages you want to keep.", all: true, board: true }, organize: { go: "Save this order", board: true },
  rotate: { go: "Save the turned pages", pick: "Tap the pages to turn.", all: true, board: true }, "delete-pages": { go: "Delete the crossed pages", pick: "Tap the pages that have to go.", board: true }, "extract-pages": { go: "Take these pages out", pick: "Tap the pages you want.", all: true, board: true },
  "reverse-pages": { go: "Save it backwards", board: true }, "duplicate-pages": { go: "Copy the picked pages", pick: "Tap the pages to copy.", board: true }, "odd-pages": { go: "Keep the odd pages" }, "even-pages": { go: "Keep the even pages" },
  crop: { go: "Trim the edges", pick: "Tap the pages to trim.", all: true }, resize: { go: "Change the paper", pick: "Tap the pages to resize.", all: true }, compress: { go: "Squash it", busy: "Squashing" },
  "page-numbers": { go: "Number the pages", pick: "Tap a page to leave its number off.", all: true }, watermark: { go: "Print the watermark", pick: "Tap the pages that get it.", all: true }, "headers-footers": { go: "Add the lines", pick: "Tap the pages that get them.", all: true },
  grayscale: { go: "Take the colour out", pick: "Tap the pages to turn grey.", all: true }, invert: { go: "Flip the colours", pick: "Tap the pages to flip.", all: true }, annotate: { go: "Stick it on", pick: "Tap the pages that get the note.", all: true }, flatten: { go: "Flatten the form" },
  metadata: { go: "Look inside" }, "remove-metadata": { go: "Wipe it" }, ocr: { go: "Read the pages", busy: "Reading", pick: "Tap the scanned pages.", all: true }, compare: { go: "Compare them", busy: "Comparing" }, repair: { go: "Repair it", busy: "Operating" }, "extract-images": { go: "Get the pictures", pick: "Tap the pages to look in.", all: true }, "remove-blank-pages": { go: "Drop the crossed pages", pick: "Tap a page to throw it out or keep it." },
  "pdf-to-jpg": { go: "Save as JPG", pick: "Tap the pages you want.", all: true }, "pdf-to-png": { go: "Save as PNG", pick: "Tap the pages you want.", all: true }, "pdf-to-webp": { go: "Save as WebP", pick: "Tap the pages you want.", all: true }, "pdf-to-zip": { go: "Save the ZIP", pick: "Tap the pages you want.", all: true }, "pdf-to-text": { go: "Get the text", pick: "Tap the pages you want.", all: true }, "pdf-to-markdown": { go: "Get the Markdown", pick: "Tap the pages you want.", all: true }, "pdf-to-html": { go: "Get the HTML", pick: "Tap the pages you want.", all: true }, "pdf-to-word": { go: "Make a Word file", pick: "Tap the pages you want.", all: true }, "pdf-to-excel": { go: "Make an Excel file", pick: "Tap the pages with tables.", all: true }, "pdf-to-powerpoint": { go: "Make the slides", pick: "Tap the pages you want.", all: true },
  "images-to-pdf": { go: "Make the PDF" }, "create-pdf": { go: "Make the PDF" }, "markdown-to-pdf": { go: "Make the PDF" }, "csv-to-pdf": { go: "Make the PDF" }, "html-to-pdf": { go: "Make the PDF" }, "word-to-pdf": { go: "Make the PDF" }, "excel-to-pdf": { go: "Make the PDF" }, "powerpoint-to-pdf": { go: "Make the PDF" },
};
const throwsOut = new Set(["delete-pages", "remove-blank-pages"]);
const writing: Record<string, { label: string; hint: string; start: string }> = {
  "create-pdf": { label: "Your text", hint: "Every line becomes a paragraph. New pages appear when you need them.", start: "Dear landlord,\n\nThe tap is still leaking." },
  "markdown-to-pdf": { label: "Your Markdown", hint: "Headings, lists, tables, quotes and code are all set properly.", start: "# Things I hate\n\n- PDFs\n- **More** PDFs" },
  "csv-to-pdf": { label: "Your rows", hint: "The first row is the heading. Commas, semicolons and tabs all work.", start: "Name,Hates\nAda,uploads\nGrace,watermarks" },
  "html-to-pdf": { label: "Your HTML", hint: "Only words and structure are kept. Scripts never run and nothing is loaded from outside.", start: "<h1>A title</h1>\n<p>Some words.</p>" },
};
const office: Record<string, "word" | "excel" | "powerpoint"> = { "word-to-pdf": "word", "excel-to-pdf": "excel", "powerpoint-to-pdf": "powerpoint" };
const keyOf = (item: Pick<PagePlanItem, "fileIndex" | "pageIndex">) => `${item.fileIndex}:${item.pageIndex}`;
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const shift = <T,>(list: T[], from: number, to: number) => { const next = [...list]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next; };
function parseRange(value: string, plan: PagePlanItem[]) {
  const picked = new Set<string>(); const parts = value.split(/[,\s]+/).filter(Boolean); if (!parts.length) throw new Error("Type page numbers, like 1-3, 6.");
  for (const part of parts) { const [a, b = a] = part.split("-").map(Number); if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a || b > plan.length) throw new Error(`Pages go from 1 to ${plan.length}. Try something like 1-${Math.min(3, plan.length)}.`); for (let i = a; i <= b; i++) picked.add(plan[i - 1].id); }
  return picked;
}

export default function PdfWorkspace({ toolId }: { toolId: string }) {
  const tool = toolById(toolId)!, setup = setups[toolId] ?? { go: "Save" }; const isImages = toolId === "images-to-pdf", officeKind = office[toolId], writes = writing[toolId]; const many = toolId === "merge" || toolId === "compare" || isImages; const adds = toolId === "merge" || isImages;
  const [files, setFiles] = useState<File[]>([]), [plan, setPlan] = useState<PagePlanItem[]>([]), [thumbs, setThumbs] = useState<Record<string, PdfPageInfo>>({}), [picked, setPicked] = useState<Set<string>>(new Set()), [urls, setUrls] = useState<string[]>([]);
  const [range, setRange] = useState(""), [text, setText] = useState(""), [second, setSecond] = useState(""), [position, setPosition] = useState<"top" | "bottom">("bottom"), [paper, setPaper] = useState<"A4" | "Letter" | "A5">("A4"), [margin, setMargin] = useState(28), [separate, setSeparate] = useState(false), [level, setLevel] = useState<CompressLevel>("normal"), [noteX, setNoteX] = useState(10), [noteTop, setNoteTop] = useState(8), [highlight, setHighlight] = useState(true), [reads, setReads] = useState("eng");
  const [busy, setBusy] = useState(""), [drawing, setDrawing] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState(""), [made, setMade] = useState<Made | null>(null), [facts, setFacts] = useState<readonly (readonly [string, string])[]>([]), [officeText, setOfficeText] = useState(""), [look, setLook] = useState<PagePlanItem | null>(null);
  const input = useRef<HTMLInputElement>(null), known = useRef<string[]>([]), session = useRef(0); const chosen = plan.filter(item => picked.has(item.id));
  const { board, hold } = useSorting((from, to) => { if (isImages) { setFiles(list => shift(list, from, to)); setUrls(list => shift(list, from, to)); } else setPlan(list => shift(list, from, to)); setMade(null); });
  const fail = (cause: unknown) => setError(explain(cause));
  useLeaveGuard((files.length > 0 || (!!writes && !!text.trim())) && !made && toolId !== "metadata"); // looking inside a file makes nothing to lose

  useEffect(() => { known.current = urls; }, [urls]);
  useEffect(() => () => known.current.forEach(url => URL.revokeObjectURL(url)), []);
  // A file handed over by another tool.
  useEffect(() => { const files = takeOver(); if (!files.length) return; const timer = window.setTimeout(() => void add(files), 0); return () => clearTimeout(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(incoming: File[]) {
    if (!incoming.length || busy) return; setError(""); setNotice(""); setMade(null); setFacts([]); prepare(toolId);
    if (isImages) { const good = incoming.filter(file => /^image\//.test(file.type) || /\.(jpe?g|png|webp|heic|gif|bmp|avif)$/i.test(file.name)); if (good.length < incoming.length) setError("Only pictures can go in here."); setFiles(list => [...list, ...good]); setUrls(list => [...list, ...good.map(file => URL.createObjectURL(file))]); warmUp(); return; }
    if (officeKind || writes) return void readIn(incoming[0]);
    if (incoming.some(file => !/\.pdf$/i.test(file.name) && file.type !== "application/pdf")) { setError(`${incoming.find(file => !/\.pdf$/i.test(file.name))?.name ?? "That"} is not a PDF. This tool only takes PDFs.`); return; }
    const pair = toolId === "compare" && files.length === 1; const keep = adds || pair; const first = keep ? files.length : 0; const next = keep ? [...files, ...incoming] : many ? incoming : [incoming[0]];
    if (toolId === "compare" && next.length > 2) { setError("Two files, please. Start over to pick others."); return; }
    if (toolId === "repair") { setFiles(next); return; }
    const mine = ++session.current; setBusy(incoming.length > 1 ? "Opening the files" : "Opening the file");
    try {
      const engine = await loadEngine(); const pages = await engine.appendPagePlan(next, first); if (setup.board || ["crop", "resize", "watermark", "page-numbers", "headers-footers", "annotate", "flatten", "grayscale", "invert", "compress", "remove-metadata", "ocr", "odd-pages", "even-pages", "remove-blank-pages"].includes(toolId)) await engine.checkEditable(next.slice(first));
      setFiles(next); setPlan(list => { const all = keep ? [...list, ...pages] : pages; return toolId === "reverse-pages" ? [...all].reverse() : all; }); setPicked(old => new Set([...(keep ? old : []), ...(setup.all ? pages.map(p => p.id) : [])])); if (!keep) setThumbs({});
      if (adds === false && incoming.length > 1 && !many) setNotice("One file at a time here. We took the first.");
      setBusy(""); setDrawing(true); await engine.createThumbnails(next, first, info => { if (mine === session.current) setThumbs(list => ({ ...list, [keyOf(info)]: info })); });
    } catch (cause) { fail(cause); } finally { setBusy(""); setDrawing(false); }
  }
  async function readIn(file: File) { setFiles([file]); setError(""); setOfficeText(""); setMade(null); setBusy("Reading"); try { if (officeKind) setOfficeText(await (await loadOffice()).previewOfficeFile(file, officeKind)); else setText(await file.text()); } catch (cause) { setFiles([]); fail(cause); } finally { setBusy(""); } }
  function startOver() { session.current++; urls.forEach(url => URL.revokeObjectURL(url)); setUrls([]); setFiles([]); setPlan([]); setThumbs({}); setPicked(new Set()); setRange(""); setError(""); setNotice(""); setMade(null); setFacts([]); setOfficeText(""); setLook(null); }
  const change = (next: PagePlanItem[]) => { setPlan(next); setMade(null); };
  const toggle = (id: string) => { setMade(null); setPicked(old => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; }); };
  const turn = (ids: Set<string>, by: number) => change(plan.map(item => ids.has(item.id) ? { ...item, rotation: (item.rotation + by + 360) % 360 } : item));
  function drop(id: string, card?: Element | null) { const gone = () => { change(plan.filter(item => item.id !== id)); setPicked(old => { const next = new Set(old); next.delete(id); return next; }); }; if (card && !matchMedia("(prefers-reduced-motion: reduce)").matches) card.animate([{ transform: "none", borderRadius: "0" }, { transform: "scale(.55,.5) rotate(9deg) skewX(8deg)", borderRadius: "30% 45% 38% 50%", offset: .45 }, { transform: "translateY(90px) scale(.12) rotate(70deg)", borderRadius: "50%", opacity: 0 }], { duration: 300, easing: "ease-in" }).onfinish = gone; else gone(); }

  async function run() {
    setError(""); setNotice(""); setMade(null); setBusy(setup.busy ?? "Working"); const say = (message: string) => setBusy(message);
    try {
      const e = await loadEngine(); const indices = chosen.map(item => item.pageIndex), ids = chosen.map(item => item.id); let result: Made;
      if (setup.pick && !throwsOut.has(toolId) && toolId !== "duplicate-pages" && toolId !== "rotate" && !chosen.length) throw new Error("Pick at least one page.");
      switch (toolId) {
        case "create-pdf": result = await e.createPdf(text); break; case "markdown-to-pdf": result = await e.markdownToPdf(text, files); break; case "csv-to-pdf": result = await e.csvToPdf(text, files); break; case "html-to-pdf": result = await e.htmlToPdf(text, files); break;
        case "word-to-pdf": result = await (await loadOffice()).wordToPdf(files[0]); break; case "excel-to-pdf": result = await (await loadOffice()).excelToPdf(files[0]); break; case "powerpoint-to-pdf": result = await (await loadOffice()).powerPointToPdf(files[0]); break;
        case "pdf-to-word": result = await (await loadOffice()).pdfToWord(files[0], indices); break; case "pdf-to-excel": result = await (await loadOffice()).pdfToExcel(files[0], indices); break; case "pdf-to-powerpoint": result = await (await loadOffice()).pdfToPowerPoint(files[0], indices); break;
        case "images-to-pdf": result = await e.imagesToPdf(files); break; case "repair": result = await e.repairPdf(files[0]); break; case "ocr": result = await e.ocrPdf(files[0], indices, say, reads.split("+")); break; case "compare": result = await e.comparePdfs(files); break;
        case "compress": { const r = await e.compressPdf(files[0], level, say); result = r; const saved = Math.round((1 - r.after / r.before) * 100); result = { ...r, said: `${size(r.before)} went in, ${size(r.after)} came out${saved ? `. ${saved}% gone` : ""}. ${r.said}` }; break; }
        case "metadata": setFacts(await e.readMetadata(files[0])); return; case "remove-metadata": result = await e.removeMetadata(files[0]); break;
        case "pdf-to-text": case "pdf-to-markdown": result = await e.extractText(files[0], toolId === "pdf-to-markdown", indices); break; case "pdf-to-html": result = await e.exportHtml(files[0], indices); break;
        case "pdf-to-jpg": case "pdf-to-png": case "pdf-to-webp": case "pdf-to-zip": result = await e.exportImages(files[0], indices, toolId === "pdf-to-jpg" ? "jpeg" : toolId === "pdf-to-webp" ? "webp" : "png", 2, toolId === "pdf-to-zip", say); break;
        case "extract-images": result = await e.extractEmbeddedImages(files[0], indices, say); break; case "grayscale": case "invert": result = await e.exportRasterPdf(files[0], indices, toolId, say); break;
        case "annotate": result = await e.exportAnnotation(files, plan, ids, { text, x: noteX, top: noteTop, highlight }); break;
        case "crop": case "resize": case "page-numbers": case "watermark": case "headers-footers": case "flatten": result = await e.exportAdjusted(files, plan, toolId, { text: toolId === "watermark" ? text || "DRAFT" : text, secondaryText: second, position, margin, paper, selectedIds: ids }); break;
        case "split": result = await e.exportSplit(files, chosen, separate); break; case "extract-pages": result = await e.exportPagePlan(files, chosen, "extracted"); break; case "rotate": result = await e.exportPagePlan(files, plan, "rotated"); break;
        case "delete-pages": case "remove-blank-pages": if (!picked.size) throw new Error("Nothing is crossed out yet. Tap the pages that have to go."); if (picked.size === plan.length) throw new Error("That's every page. Keep at least one."); result = await e.exportPagePlan(files, plan.filter(item => !picked.has(item.id)), toolId === "delete-pages" ? "pages-removed" : "blank-pages-removed"); break;
        case "duplicate-pages": if (!picked.size) throw new Error("Tap the pages to copy first."); result = await e.exportPagePlan(files, plan.flatMap(item => picked.has(item.id) ? [item, { ...item, id: crypto.randomUUID() }] : [item]), "duplicated"); break;
        case "odd-pages": case "even-pages": { const kept = plan.filter((_, i) => i % 2 === (toolId === "odd-pages" ? 0 : 1)); if (!kept.length) throw new Error("A one page file has no even pages."); result = await e.exportPagePlan(files, kept, toolId); break; }
        case "reverse-pages": result = await e.exportPagePlan(files, plan, "reversed"); break;
        default: result = await e.exportPagePlan(files, plan, toolId === "merge" ? "merged" : "organized");
      }
      save(result); setMade(result);
    } catch (cause) { fail(cause); } finally { setBusy(""); }
  }
  async function findBlank() { setBusy("Looking for blank pages"); setError(""); try { const blank = await (await loadEngine()).findBlankPages(files[0]); setPicked(new Set(plan.filter(item => blank.includes(item.pageIndex)).map(item => item.id))); setNotice(blank.length ? `${count(blank.length, "page")} ${blank.length === 1 ? "looks" : "look"} empty and ${blank.length === 1 ? "is" : "are"} crossed out. Check before you drop ${blank.length === 1 ? "it" : "them"}.` : "No empty pages found. You can still cross some out yourself."); } catch (cause) { fail(cause); } finally { setBusy(""); } }

  const ready = writes ? Boolean(text.trim()) : toolId === "compare" ? files.length === 2 : files.length > 0 && (isImages || officeKind || toolId === "repair" || plan.length > 0);
  const summary = busy ? "" : isImages ? count(files.length, "picture") : writes || officeKind || toolId === "repair" ? "" : throwsOut.has(toolId) ? `${picked.size} out, ${plan.length - picked.size} stay` : setup.pick ? `${picked.size} of ${count(plan.length, "page")}` : toolId === "merge" ? `${count(files.length, "file")}, ${count(plan.length, "page")}` : count(plan.length, "page");
  const bar = <div className="gobar"><button className="button button-main export-button" disabled={!ready || !!busy} onClick={() => void run()}>{busy ? <><i className="working" aria-hidden="true" />{busy}...</> : setup.go}</button>{summary && <span>{summary}</span>}</div>;
  const again = <div className="mine"><p><b>{files.length === 1 ? files[0]?.name : `${files.length} files`}</b><span>{size(files.reduce((sum, file) => sum + file.size, 0))}</span></p><input ref={input} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept={tool.takes} multiple={many} onChange={event => { const list = Array.from(event.target.files ?? []); event.target.value = ""; void add(list); }} /><button className="button" onClick={() => input.current?.click()} disabled={!!busy}>{toolId === "merge" ? "Add more PDFs" : isImages ? "Add more pictures" : toolId === "compare" && files.length === 1 ? "Add the second PDF" : "Use another file"}</button><button className="plain" onClick={startOver} disabled={!!busy}>Start over</button></div>;
  const messages = <><div aria-live="polite">{notice && <p className="feedback note">{notice}</p>}</div>{error && <p ref={intoView} className="feedback error" role="alert">{error}{/Unlock PDF/.test(error) && <> <Link href="/tools/unlock">Open Unlock PDF</Link></>}{/Repair PDF/.test(error) && <> <Link href="/tools/repair">Open Repair PDF</Link></>}{/Searchable PDF/.test(error) && <> <Link href="/tools/ocr">Open Searchable PDF</Link></>}</p>}</>;

  if (writes) return <div className="desk" data-tool={toolId}><div className="sheet writing" onFocus={() => prepare(toolId)}>
    <div className="writing-top"><label htmlFor="create-text">{writes.label}</label>{tool.takes && <><input ref={input} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept={tool.takes} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void readIn(file); }} /><button className="button" onClick={() => input.current?.click()}>Open a file</button></>}</div>
    <textarea id="create-text" value={text} onChange={event => { setText(event.target.value); setMade(null); }} placeholder={writes.start} rows={13} spellCheck={toolId === "create-pdf"} /><p className="hint">{writes.hint}</p>
    {toolId === "html-to-pdf" && text.trim() && <div className="html-preview" tabIndex={0} aria-label="What will be kept" dangerouslySetInnerHTML={{ __html: safeHtmlMarkup(text) }} />}</div>{messages}{made && <Done made={made} tool={toolId} />}{bar}</div>;
  if (!files.length) return <div className="desk" data-tool={toolId}><Drop accept={tool.takes} multiple={many} onFiles={list => void add(list)} what={isImages ? "pictures" : toolId === "compare" ? "both PDFs" : officeKind ? `a ${tool.takes} file` : toolId === "merge" ? "PDFs" : "a PDF"} button={busy ? `${busy}...` : isImages ? "Choose pictures" : toolId === "merge" ? "Choose PDFs" : toolId === "compare" ? "Choose two PDFs" : officeKind ? `Choose a ${tool.takes} file` : "Choose a PDF"} />{messages}</div>;

  return <div className="desk has-file" data-tool={toolId}>{again}
    {officeKind && <div className="sheet office"><h2>What we could read</h2><pre tabIndex={0}>{officeText || "Reading..."}</pre></div>}
    {toolId === "repair" && <div className="sheet office"><h2>On the table</h2><p>Press repair. We&apos;ll save every page that can still be read.</p></div>}
    {options()}
    {isImages && <div className="pages" ref={board}>{files.map((file, i) => <article key={urls[i]} data-sort={i} className="page-card" onPointerDown={event => hold(event, i)}><div className="page-image"><img src={urls[i]} alt={file.name} draggable={false} /></div><Tools index={i} last={files.length - 1} what="picture" onMove={to => { setFiles(list => shift(list, i, to)); setUrls(list => shift(list, i, to)); }} onDrop={() => { URL.revokeObjectURL(urls[i]); setFiles(list => list.filter((_, n) => n !== i)); setUrls(list => list.filter((_, n) => n !== i)); }} /></article>)}</div>}
    {plan.length > 0 && <div className="pages" ref={board} role="group" aria-label="Pages">{plan.map((item, i) => { const info = thumbs[keyOf(item)], on = picked.has(item.id), out = throwsOut.has(toolId) && on, off = toolId === "odd-pages" ? i % 2 === 1 : toolId === "even-pages" ? i % 2 === 0 : setup.pick && !throwsOut.has(toolId) && !on; const wide = info ? (item.rotation % 180 ? info.height / info.width : info.width / info.height) : .72;
      return <article key={item.id} data-sort={setup.board ? i : undefined} className={`page-card ${off ? "is-off" : ""} ${out ? "is-out" : ""} ${setup.pick && on && !out ? "is-on" : ""}`} onPointerDown={setup.board ? event => hold(event, i) : undefined}>
        <button className="page-image" aria-pressed={setup.pick ? on : undefined} aria-label={setup.pick ? `Page ${i + 1}, ${on ? "picked" : "not picked"}` : `Look closer at page ${i + 1}`} onClick={() => setup.pick ? toggle(item.id) : setLook(item)}>
          <span className="page-paper" style={{ aspectRatio: wide, "--wide": wide } as CSSProperties}>{info ? <img src={info.thumbnail} alt="" draggable={false} style={{ transform: `translate(-50%,-50%) rotate(${item.rotation}deg)`, width: item.rotation % 180 ? `${100 / wide}%` : "100%", filter: !on ? undefined : toolId === "grayscale" ? "grayscale(1)" : toolId === "invert" ? "invert(1)" : undefined }} /> : <i className={drawing || busy ? "page-wait" : ""} />}{marks(info, i, on)}</span></button>
        <Tools index={i} last={plan.length - 1} what="page" name={files.length > 1 ? `${files[item.fileIndex]?.name}, p. ${item.pageIndex + 1}` : undefined} onMove={setup.board ? to => change(shift(plan, i, to)) : undefined} onTurn={setup.board ? () => turn(new Set([item.id]), 90) : undefined} onCopy={setup.board && !setup.pick ? () => change([...plan.slice(0, i + 1), { ...item, id: crypto.randomUUID() }, ...plan.slice(i + 1)]) : undefined} onLook={setup.pick ? () => setLook(item) : undefined} onDrop={setup.board && !throwsOut.has(toolId) ? card => drop(item.id, card) : undefined} />
      </article>; })}</div>}
    {facts.length > 0 && <div className="sheet facts" role="status"><h2>What it says about you</h2><dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><Link href="/tools/remove-metadata" className="button">Wipe it</Link></div>}
    {messages}{made && <Done made={made} tool={toolId} />}{bar}
    {look && <Closer file={files[look.fileIndex]} item={plan.find(p => p.id === look.id) ?? look} number={plan.findIndex(p => p.id === look.id) + 1} close={() => setLook(null)} />}
  </div>;

  /** What the tool will add, shown on the small pages before anything is made. */
  function marks(info: PdfPageInfo | undefined, index: number, on: boolean) {
    if (!info || !on) return null;
    if (toolId === "page-numbers") return <span className={`mark mark-number ${position}`}>{index + 1} / {plan.length}</span>;
    if (toolId === "watermark") return <span className="mark mark-water" style={{ fontSize: `${Math.min(19, 150 / (text || "DRAFT").length)}cqw` }}>{text || "DRAFT"}</span>;
    if (toolId === "headers-footers") return <>{text && <span className="mark mark-number top">{text}</span>}{second && <span className="mark mark-number bottom">{second}</span>}</>;
    if (toolId === "crop") return <span className="mark mark-crop" style={{ inset: `${Math.min(45, margin / info.height * 100)}% ${Math.min(45, margin / info.width * 100)}%` }} />;
    if (toolId === "annotate" && (text || highlight)) return <span className={`mark mark-note ${highlight ? "is-yellow" : ""}`} style={{ left: `${noteX}%`, top: `${noteTop}%` }}>{text}</span>;
    return null;
  }
  function options() {
    const range_ = setup.pick && plan.length > 1 && <form className="pickbar" onSubmit={event => { event.preventDefault(); try { setPicked(parseRange(range, plan)); setError(""); setMade(null); } catch (cause) { fail(cause); } }}><p>{setup.pick}</p><button type="button" className="button" onClick={() => setPicked(new Set(plan.map(item => item.id)))}>All</button><button type="button" className="button" onClick={() => setPicked(new Set())}>None</button><input value={range} onChange={event => setRange(event.target.value)} placeholder="1-3, 6" aria-label="Page positions" inputMode="text" /><button className="button">Pick</button></form>;
    const words = (label: string, value: string, set: (v: string) => void, hint: string) => <label>{label}<input value={value} onChange={event => { set(event.target.value); setMade(null); }} placeholder={hint} /></label>;
    const place = <fieldset className="choice"><legend>Where</legend>{(["bottom", "top"] as const).map(v => <label key={v}><input type="radio" name="where" checked={position === v} onChange={() => setPosition(v)} /><span>{v === "top" ? "Top" : "Bottom"}</span></label>)}</fieldset>;
    const own = toolId === "split" ? <label className="tick"><input type="checkbox" checked={separate} onChange={event => { setSeparate(event.target.checked); setMade(null); }} /><span>Every page as its own PDF</span></label>
      : toolId === "rotate" ? <><button className="button" onClick={() => turn(picked, 270)}>Turn left</button><button className="button" onClick={() => turn(picked, 90)}>Turn right</button></>
      : toolId === "remove-blank-pages" ? <button className="button" onClick={() => void findBlank()} disabled={!!busy}>Find the blank ones</button>
      : toolId === "watermark" ? words("Watermark text", text, setText, "DRAFT") : toolId === "headers-footers" ? <>{words("Header", text, setText, "At the top")}{words("Footer", second, setSecond, "At the bottom")}</> : toolId === "page-numbers" ? place
      : toolId === "crop" ? <label>Trim margin, in points<input type="number" min={0} max={300} value={margin} onChange={event => setMargin(Math.max(0, Number(event.target.value)))} /><small>{(margin / 28.35).toFixed(1)} cm off every side</small></label>
      : toolId === "resize" ? <fieldset className="choice"><legend>Paper</legend>{(["A4", "Letter", "A5"] as const).map(v => <label key={v}><input type="radio" name="paper" checked={paper === v} onChange={() => setPaper(v)} /><span>{v}</span></label>)}</fieldset>
      : toolId === "compress" ? <fieldset className="choice"><legend>How hard</legend>{([["gentle", "Gentle", "for print"], ["normal", "Normal", "for email"], ["hard", "Hard", "for picky forms"], ["pictures", "Pictures", "text is lost"]] as const).map(([v, label, hint]) => <label key={v}><input type="radio" name="level" checked={level === v} onChange={() => { setLevel(v); setMade(null); }} /><span>{label}<small>{hint}</small></span></label>)}</fieldset>
      : toolId === "ocr" ? <fieldset className="choice"><legend>Language of the scan</legend>{([["eng", "English", ""], ["hin", "Hindi", "हिन्दी"], ["hin+eng", "Both", "mixed pages"]] as const).map(([v, label, hint]) => <label key={v}><input type="radio" name="reads" checked={reads === v} onChange={() => { setReads(v); setMade(null); void fetchReader(v.split("+")).catch(() => undefined); }} /><span>{label}{hint && <small>{hint}</small>}</span></label>)}</fieldset>
      : toolId === "annotate" ? <>{words("Your note", text, setText, "Leave empty for a highlight")}<label>From the left<input type="range" min={0} max={80} value={noteX} onChange={event => setNoteX(Number(event.target.value))} /></label><label>From the top<input type="range" min={0} max={94} value={noteTop} onChange={event => setNoteTop(Number(event.target.value))} /></label><label className="tick"><input type="checkbox" checked={highlight} onChange={event => setHighlight(event.target.checked)} /><span>Yellow behind it</span></label></>
      : null;
    return range_ || own ? <div className="sheet options">{own && <div className="options-own">{own}</div>}{range_}</div> : null;
  }
}

function Tools({ index, last, what, name, onMove, onTurn, onCopy, onLook, onDrop }: { index: number; last: number; what: string; name?: string; onMove?: (to: number) => void; onTurn?: () => void; onCopy?: () => void; onLook?: () => void; onDrop?: (card: Element | null) => void }) {
  const icon = (d: string) => <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={d} /></svg>; const n = index + 1;
  return <div className="page-foot"><span className="page-number">{n}</span>{name && <span className="page-from" title={name}>{name}</span>}
    <span className="page-tools">{onMove && <><button aria-label={`Move ${what} ${n} earlier`} disabled={!index} onClick={() => onMove(index - 1)}>{icon("M12 4 6 10l6 6")}</button><button aria-label={`Move ${what} ${n} later`} disabled={index === last} onClick={() => onMove(index + 1)}>{icon("m8 4 6 6-6 6")}</button></>}
      {onTurn && <button aria-label={`Turn ${what} ${n}`} onClick={onTurn}>{icon("M15.5 11A5.5 5.5 0 1 1 10 5h4M12 2l3 3-3 3")}</button>}{onCopy && <button aria-label={`Copy ${what} ${n}`} onClick={onCopy}>{icon("M7 7h9v10H7zM4 13V3h9")}</button>}{onLook && <button aria-label={`Look closer at ${what} ${n}`} onClick={onLook}>{icon("M9 4a5 5 0 1 1 0 10A5 5 0 0 1 9 4zM12.7 12.7 17 17")}</button>}
      {onDrop && <button aria-label={`Remove ${what} ${n}`} onClick={event => onDrop(event.currentTarget.closest(".page-card"))}>{icon("m5 5 10 10M15 5 5 15")}</button>}{onMove && <span data-grip className="grip" aria-hidden="true">{icon("M7 5h.01M13 5h.01M7 10h.01M13 10h.01M7 15h.01M13 15h.01")}</span>}</span></div>;
}
function Closer({ file, item, number, close }: { file: File; item: PagePlanItem; number: number; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null); const [url, setUrl] = useState(""), [bad, setBad] = useState(false);
  useEffect(() => { box.current?.showModal(); let live = true; void loadEngine().then(e => e.renderFullPreview(file, item.pageIndex)).then(u => live && setUrl(u)).catch(() => live && setBad(true)); return () => { live = false; }; }, [file, item.pageIndex]);
  return <dialog ref={box} className="closer" aria-label={`Page ${number}`} onClose={close} onClick={event => event.target === box.current && box.current.close()}><button className="button" onClick={() => box.current?.close()}>Close</button>{url ? <img src={url} alt={`Page ${number} of the PDF`} style={{ transform: `rotate(${item.rotation}deg)` }} /> : <p>{bad ? "This page can't be drawn, sorry." : "Drawing it..."}</p>}</dialog>;
}
