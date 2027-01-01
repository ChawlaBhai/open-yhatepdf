"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import Done from "@/components/Done";
import Drop from "@/components/Drop";
import { explain, intoView, loadEngine, save } from "@/lib/engine";
import { useLeaveGuard } from "@/lib/use-leave-guard";
import type { Made } from "@/lib/pdf-types";

type Filter = "original" | "document" | "grayscale" | "blackwhite";
type Scan = { id: string; name: string; source: string; rotation: number; filter: Filter; brightness: number; contrast: number; crop: number };
const cssFilter = (scan: Scan) => `${scan.filter === "grayscale" || scan.filter === "blackwhite" ? "grayscale(1) " : ""}${scan.filter === "blackwhite" ? "contrast(2.2) " : scan.filter === "document" ? "contrast(1.25) saturate(.75) " : ""}brightness(${scan.brightness}%) contrast(${scan.contrast}%)`;
const load = (scan: Scan) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error(`${scan.name} can't be opened as a picture.`)); image.src = scan.source; });
/** Safari has no canvas filters, so the same sums are done by hand there. */
function filterByHand(c: CanvasRenderingContext2D, w: number, h: number, scan: Scan) {
  const image = c.getImageData(0, 0, w, h), d = image.data, grey = scan.filter === "grayscale" || scan.filter === "blackwhite", first = scan.filter === "blackwhite" ? 2.2 : scan.filter === "document" ? 1.25 : 1, sat = scan.filter === "document" ? .75 : 1, b = scan.brightness / 100, k = scan.contrast / 100;
  for (let i = 0; i < d.length; i += 4) { const l = d[i] * .213 + d[i + 1] * .715 + d[i + 2] * .072; for (let j = 0; j < 3; j++) { let v = grey ? l : d[i + j]; v = (v - 128) * first + 128; if (sat !== 1) v = l + (v - l) * sat; v = v * b; d[i + j] = (v - 128) * k + 128; } } c.putImageData(image, 0, 0);
}
async function prepare(scan: Scan) {
  const image = await load(scan), scale = Math.min(1, 2600 / Math.max(image.width, image.height)), crop = Math.min(image.width, image.height) * scan.crop / 100, sw = image.width - crop * 2, sh = image.height - crop * 2, upright = scan.rotation % 180 === 0; const canvas = document.createElement("canvas"); canvas.width = Math.round((upright ? sw : sh) * scale); canvas.height = Math.round((upright ? sh : sw) * scale);
  const c = canvas.getContext("2d", { alpha: false }); if (!c) throw new Error("This browser can't clean up pictures."); const can = "filter" in c; c.save(); if (can) c.filter = cssFilter(scan); c.translate(canvas.width / 2, canvas.height / 2); c.rotate(scan.rotation * Math.PI / 180); c.scale(scale, scale); c.drawImage(image, crop, crop, sw, sh, -sw / 2, -sh / 2, sw, sh); c.restore(); if (!can) filterByHand(c, canvas.width, canvas.height, scan); return canvas.toDataURL("image/jpeg", .88);
}
export default function ScanStudio() {
  const [pages, setPages] = useState<Scan[]>([]), [active, setActive] = useState(""), [busy, setBusy] = useState(""), [error, setError] = useState(""), [made, setMade] = useState<Made | null>(null); const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null), retake = useRef(""); const now = pages.find(page => page.id === active) ?? pages[0], at = pages.findIndex(page => page.id === now?.id);
  useLeaveGuard(pages.length > 0 && !made);
  function add(files: File[]) {
    const pictures = files.filter(file => file.type.startsWith("image/")); if (pictures.length < files.length) setError("Only pictures can go in here."); else setError(""); if (!pictures.length) return; setMade(null);
    const scans = pictures.map((file): Scan => ({ id: crypto.randomUUID(), name: file.name, source: URL.createObjectURL(file), rotation: 0, filter: "document", brightness: 104, contrast: 112, crop: 0 }));
    const old = retake.current; retake.current = ""; if (old) { setPages(list => list.map(page => page.id === old ? { ...scans[0], id: old } : page)); setActive(old); } else { setPages(list => [...list, ...scans]); setActive(scans[scans.length - 1].id); }
  }
  const patch = (change: Partial<Scan>) => { setMade(null); setPages(list => list.map(page => page.id === now?.id ? { ...page, ...change } : page)); };
  const move = (by: number) => { const to = at + by; if (to < 0 || to >= pages.length) return; setPages(list => { const next = [...list]; const [item] = next.splice(at, 1); next.splice(to, 0, item); return next; }); };
  async function run() { setError(""); setMade(null); try { const clean: string[] = []; for (const page of pages) { setBusy(`Cleaning page ${clean.length + 1}`); clean.push(await prepare(page)); } setBusy("Saving"); const result = await (await loadEngine()).scannedPagesToPdf(clean); save(result); setMade(result); } catch (cause) { setError(explain(cause)); } finally { setBusy(""); } }
  const inputs = <><input ref={gallery} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept="image/*" multiple onChange={event => { add(Array.from(event.target.files ?? [])); event.target.value = ""; }} /><input ref={camera} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept="image/*" capture="environment" onChange={event => { add(Array.from(event.target.files ?? [])); event.target.value = ""; }} /></>;
  const slider = (label: string, key: "brightness" | "contrast" | "crop", min: number, max: number) => now && <label>{label} <b>{now[key]}%</b><input type="range" min={min} max={max} value={now[key]} onChange={event => patch({ [key]: Number(event.target.value) })} /></label>;
  if (!pages.length) return <div className="desk"><Drop accept="image/*" multiple onFiles={add} what="photos" button="Choose photos"><button className="button only-touch" onClick={() => camera.current?.click()}>Open the camera</button></Drop>{inputs}{error && <p ref={intoView} className="feedback error" role="alert">{error}</p>}</div>;
  return <div className="desk has-file">{inputs}
    <div className="mine"><p><b>{pages.length === 1 ? "1 page" : `${pages.length} pages`}</b><span>photographed</span></p><button className="button only-touch" onClick={() => camera.current?.click()}>Next page</button><button className="button" onClick={() => gallery.current?.click()}>Add photos</button></div>
    <div className="scan"><div className="strip" role="group" aria-label="Pages">{pages.map((page, i) => <button key={page.id} aria-pressed={now.id === page.id} aria-label={`Page ${i + 1}`} onClick={() => setActive(page.id)}><img src={page.source} alt="" style={{ filter: cssFilter(page), transform: `rotate(${page.rotation}deg)` }} /><span>{i + 1}</span></button>)}</div>
      <div className="scan-paper"><img src={now.source} alt={`Page ${at + 1}, cleaned up`} style={{ filter: cssFilter(now), transform: `rotate(${now.rotation}deg)`, clipPath: `inset(${now.crop}%)` }} /></div>
      <div className="sheet scan-controls"><label>Clean up<select value={now.filter} onChange={event => patch({ filter: event.target.value as Filter })}><option value="document">Like a document</option><option value="original">Leave it alone</option><option value="grayscale">Grey</option><option value="blackwhite">Hard black and white</option></select></label>{slider("Brightness", "brightness", 70, 140)}{slider("Contrast", "contrast", 70, 180)}{slider("Trim edges", "crop", 0, 15)}
        <div className="row"><button className="button" onClick={() => patch({ rotation: (now.rotation + 90) % 360 })}>Turn</button><button className="button" disabled={at === 0} onClick={() => move(-1)}>Earlier</button><button className="button" disabled={at === pages.length - 1} onClick={() => move(1)}>Later</button></div><div className="row"><button className="button" onClick={() => { retake.current = now.id; (matchMedia("(pointer: coarse)").matches ? camera : gallery).current?.click(); }}>Do it again</button><button className="button" onClick={() => { URL.revokeObjectURL(now.source); setPages(list => list.filter(page => page.id !== now.id)); }}>Throw away</button></div></div></div>
    {error && <p ref={intoView} className="feedback error" role="alert">{error}</p>}{made && <Done made={made} tool="scan-to-pdf" />}
    <div className="gobar studio-export"><button className="button button-main" onClick={() => void run()} disabled={!!busy}>{busy ? <><i className="working" aria-hidden="true" />{busy}...</> : "Make the PDF"}</button><span>{pages.length === 1 ? "1 page" : `${pages.length} pages`}</span></div>
  </div>;
}
