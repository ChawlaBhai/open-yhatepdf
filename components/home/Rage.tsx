"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import Glyph from "@/components/Glyph";
import { useSent } from "@/components/Meter";
import { useDropAnywhere } from "@/components/Drop";
import type { Mood } from "@/components/home/face";
import type { Paper } from "@/components/home/paper";
import { explain, handOver, loadEngine, prepare, save, size } from "@/lib/engine";
import { useLeaveGuard } from "@/lib/use-leave-guard";

type Act = "tear" | "staple" | "crush" | "sign" | "black" | "stamp"; type Entry = { id: number; did: string; real: string; tool: string; ms: number };
const acts: { id: Act; label: string; glyph: string; tool: string }[] = [{ id: "tear", label: "Tear", glyph: "split", tool: "split" }, { id: "staple", label: "Staple", glyph: "merge", tool: "merge" }, { id: "crush", label: "Crush", glyph: "compress", tool: "compress" }, { id: "sign", label: "Scribble", glyph: "sign", tool: "sign" }, { id: "black", label: "Redact", glyph: "redact", tool: "redact" }, { id: "stamp", label: "Stamp", glyph: "watermark", tool: "watermark" }];
/** The mat cools down as you do: from seeing red to the calm green of the rest of the site. */
const heat = ["#ad2318", "#a02149", "#832a73", "#583593", "#2d4f9c", "#17647f", "#14664f"];
const lines: Record<Act | "poke" | "own", string[]> = {
  tear: ["You can keep that one. It's the terms.", "I have more pages. I always have more pages.", "That one was load-bearing!"],
  staple: ["Ow. In the forehead. Classy.", "We were on a break.", "So now I'm longer. Well done."],
  crush: ["I was full resolution! FULL RESOLUTION!", "I can feel my margins.", "Fine. I didn't need those pixels."],
  sign: ["That is not a signature. That's a cry for help.", "Not like that.", "Did a spider help you?"],
  black: ["Hey! Who turned off the paragraph?", "People need to read that. Nobody does. But still.", "Very mysterious. Very legal."],
  stamp: ["I've been called worse. By printers.", "Crooked. I love it. I hate it.", "Is that ink washable?"],
  poke: ["Can I help you? No.", "Please hold.", "I'm not editable.", "Have you tried printing me?", "That's not a button."], own: ["Oh. You brought a friend.", "This one looks important. Shame."],
};
const stamps = ["NOT AGAIN", "HATED", "WHO ASKED", "NO."]; const PAGE_W = 620;
const n = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;
const clock = () => performance.now();
const sleep = (ms: number) => new Promise(done => setTimeout(done, ms));

export default function Rage() {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), paper = useRef<Paper | null>(null), input = useRef<HTMLInputElement>(null);
  const doc = useRef<{ file: File | null; scraps: File[]; count: number; own: boolean; first: HTMLCanvasElement | null; locked: boolean; done: number; staples: number }>({ file: null, scraps: [], count: 4, own: false, first: null, locked: false, done: 0, staples: 0 });
  const [up, setUp] = useState(false), [tool, setTool] = useState<Act | null>(null), [busy, setBusy] = useState(false), [says, setSays] = useState("You'll fill me in eventually. They all do."), [log, setLog] = useState<Entry[]>([]), [info, setInfo] = useState({ name: "FINAL_final_v7.pdf", pages: 4, bytes: 702988 }), [lock, setLock] = useState<"" | "shut" | "open">(""), [error, setError] = useState(""), [over, setOver] = useState(false), [stapler, setStapler] = useState(0), [saved, setSaved] = useState(false), [mine, setMine] = useState(false);
  useLeaveGuard(mine && log.length > 0 && !saved); // the sample can be had again any time; your own file with your changes can not
  const told = useRef<Record<string, number>>({}), strokes = useRef<{ x: number; y: number }[][]>([]), hand = useRef<{ id: number; x: number; y: number; kind: "pull" | "draw" | "poke"; far: number } | null>(null), [drawn, setDrawn] = useState(0), holding = useRef(0), busyRef = useRef(false), calm = useRef(false), wakeUp = useRef<() => Promise<void>>(async () => undefined); const { sent } = useSent();
  const say = (key: keyof typeof lines) => { const list = lines[key], i = told.current[key] ?? 0; told.current[key] = i + 1; setSays(list[i % list.length]); };
  const feel = (mood: Mood, ms?: number) => paper.current?.feel(mood, ms);

  // The paper comes to life at the first sign of a visitor, or after three seconds. Until then, and without WebGL, there is a plain picture of it.
  useEffect(() => {
    let gone = false; calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let started: Promise<void> | null = null; const start = async () => { const { makePaper } = await import("@/components/home/paper"); if (gone || !canvas.current) return; const made = makePaper(canvas.current, calm.current); if (!made) return; const image = new Image(); image.src = "/sample/page-1.webp"; try { await image.decode(); } catch { return; } if (gone) return made.end(); paper.current = made; if (!doc.current.first) { const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; c.getContext("2d")!.drawImage(image, 0, 0); doc.current.first = c; made.pages(c, null, 4, [.09, .185, .82, .32]); } setUp(true); };
    const wake = () => (started ??= start().catch(() => undefined)); wakeUp.current = wake; const timer = window.setTimeout(wake, 3200), signs = ["pointermove", "pointerdown", "touchstart", "keydown", "scroll"] as const; for (const sign of signs) window.addEventListener(sign, wake, { once: true, passive: true });
    return () => { gone = true; clearTimeout(timer); for (const sign of signs) window.removeEventListener(sign, wake); paper.current?.end(); paper.current = null; };
  }, []);
  useEffect(() => { const step = Math.min(heat.length - 1, log.length); document.body.style.setProperty("--heat", heat[step]); paper.current?.settle(step > 4 ? "sorry" : step > 2 ? "bored" : "smug"); return () => { document.body.style.removeProperty("--heat"); }; }, [log.length]);

  const sample = useRef<Promise<File> | null>(null);
  const ready = useCallback(() => (sample.current ??= fetch("/sample/FINAL_final_v7.pdf").then(async r => { if (!r.ok) throw new Error("The sample didn't load. Your own files still work."); return new File([await r.blob()], "FINAL_final_v7.pdf", { type: "application/pdf" }); }).catch(cause => { sample.current = null; throw cause; })), []);
  const shown = useRef(false);
  /** First sign of interest: fetch the real sample and the engine, and lay the real pages down. */
  const warm = useCallback(() => { if (shown.current) return; shown.current = true; prepare("home"); void ready().then(async file => { if (doc.current.file || busyRef.current) return; const e = await loadEngine(), first = await e.pageCanvas(file, 0, PAGE_W), second = await e.pageCanvas(file, 1, PAGE_W); if (doc.current.file || busyRef.current || doc.current.own || strokes.current.length) return; doc.current.first = first; paper.current?.pages(first, second, 4, [.09, .185, .82, .32]); }).catch(() => { shown.current = false; }); }, [ready]);
  const current = async () => (doc.current.file ??= await ready());

  /** Draw the real first pages of the real file. What lies on the mat is what you would download. */
  async function show(file: File, fresh = false) {
    const e = await loadEngine(), plan = await e.appendPagePlan([file]); const first = await e.pageCanvas(file, 0, PAGE_W), second = plan.length > 1 ? await e.pageCanvas(file, 1, PAGE_W) : null; const d = doc.current; d.file = file; d.count = plan.length; d.first = first;
    if (d.staples) staplesOn(first, d.staples); const front = !d.own && !d.scraps.length && d.count >= 4; paper.current?.pages(first, second, plan.length, d.own ? [.14, .3, .72, .3] : front ? [.09, .185, .82, .32] : [.09, .63, .82, .33]); if (fresh) paper.current?.clear(); setInfo({ name: d.own ? file.name : "FINAL_final_v7.pdf", pages: plan.length, bytes: file.size }); setDrawn(v => v + 1); return e;
  }
  const asFile = (made: { blob: Blob; name: string }) => new File([made.blob], doc.current.own ? made.name : "FINAL_final_v7.pdf", { type: "application/pdf" });
  const note = (did: string, real: string, id: string, ms: number) => { setLog(list => [...list, { id: list.length, did, real, tool: id, ms: Math.max(1, Math.round(ms)) }]); setSaved(false); doc.current.done++; prepare("home"); };

  async function perform(act: Act) {
    if (busyRef.current) return; const d = doc.current; if (d.locked) { say("poke"); setSays("Locked. You need the password. I wonder where it is."); feel("smug"); return; }
    busyRef.current = true; setBusy(true); setError(""); warm(); await Promise.race([wakeUp.current(), sleep(1500)]); const p = paper.current;
    try {
      const before = await current(), e = await loadEngine(); let t0 = 0; const timed = async <T,>(work: () => Promise<T>) => { t0 = clock(); const value = await work(); t0 = clock() - t0; return value; };
      if (act === "tear") {
        if (d.count < 2) { feel("sorry"); setSays("It's my last page. Have a heart."); return; }
        const plan = await e.appendPagePlan([before]); feel("alarmed", 1300); const work = timed(async () => [await e.exportPagePlan([before], plan.slice(0, 1), "torn-out"), await e.exportPagePlan([before], plan.slice(1), "what-is-left")] as const); const [[scrap, rest]] = await Promise.all([work, p?.tear()]); d.scraps.push(new File([scrap.blob], scrap.name, { type: "application/pdf" })); d.staples = 0; await show(asFile(rest)); say("tear"); note("Tore a page out", `Split the PDF. The page is its own ${size(scrap.blob.size)} file now, ${n(d.count, "page")} left.`, "split", t0);
      } else if (act === "staple") {
        if (!d.scraps.length) { const extra = await e.createPdf("Attachment 1 of 1.\n\nThis page was attached because you had a stapler and nothing to staple.\n\nIt adds nothing."); d.scraps.push(new File([extra.blob], "attachment.pdf", { type: "application/pdf" })); }
        const files = [before, ...d.scraps], loose = d.scraps.length; const plan = await e.appendPagePlan(files); const work = timed(() => e.exportPagePlan(files, plan, "stapled")); await p?.gather(); setStapler(v => v + 1); if (!calm.current) await sleep(230); feel("hurt", 1100); void p?.shake(1.4); const made = await work; d.scraps = []; d.staples = Math.min(3, d.staples + 1); await show(asFile(made)); say("staple"); note("Stapled it", `Merged ${n(loose + 1, "PDF")} into one with ${n(d.count, "page")}.`, "merge", t0);
      } else if (act === "crush") {
        feel("hurt", 2400); const work = timed(() => e.compressPdf(before, "hard")); await p?.crush(); const made = await work; await p?.uncrush(); const same = made.after >= made.before * .995; await show(asFile(made)); if (same) setSays("That's as small as I go. I'm mostly spite."); else say("crush"); note("Crushed it", same ? `Tried to compress. ${size(made.before)} is as small as it gets without ruining it.` : `Compressed it from ${size(made.before)} to ${size(made.after)}. The words are untouched.`, "compress", t0);
      } else {
        const plan = await e.appendPagePlan([before]); const s = strokes.current; let made;
        if (act === "sign") { const image = scribble(s); made = await timed(() => e.exportPlacedSignatures([before], plan, [{ id: "s", pageId: plan[0].id, image: image.url, label: "", x: image.x * 100, top: image.y * 100, width: image.w * 100, rotation: 0, opacity: 1 }])); }
        else if (act === "black") { const bars = s.length ? s.map(bar) : [{ x: .1, y: .1, w: .62, h: .05 }]; const words = async (f: File) => (await e.readParagraphs(f, [0]))[0].parts.reduce((sum, part) => sum + part.text.split(/\s+/).length, 0); const had = await words(before); made = await timed(() => e.exportStudio([before], plan, bars.map((b, i) => ({ id: String(i), pageId: plan[0].id, type: "redaction", x: b.x * 100, top: b.y * 100, width: b.w * 100, height: b.h * 100, rotation: 0, opacity: 1 })), "redacted")); const left = await words(asFile(made)); feel("alarmed"); await show(asFile(made)); say("black"); note("Blacked it out", `Redacted the page. Words you could copy from it before: ${had}. Now: ${left}.`, "redact", t0); return; }
        else { const at = s[0]?.[0] ?? { x: .52, y: .62 }, word = stamps[(told.current.stamp ?? 0) % stamps.length]; made = await timed(() => e.exportStudio([before], plan, [{ id: "w", pageId: plan[0].id, type: "watermark", text: word, color: "#d4301c", fontSize: 58, x: at.x * 100 - 40, top: at.y * 100 - 4, width: 80, height: 8, rotation: -14, opacity: .85 }], "stamped")); void p?.shake(1.2); feel("hurt"); await show(asFile(made)); say("stamp"); note("Stamped it", `Printed "${word}" across the page, for good.`, "watermark", t0); return; }
        feel("bored"); await show(asFile(made)); say("sign"); note("Scribbled on it", "Signed the PDF. The ink is part of the page now.", "sign", t0);
      }
    } catch (cause) { setError(explain(cause)); p?.crushTo(0); if (doc.current.file) await show(doc.current.file).catch(() => undefined); }
    finally { strokes.current = []; busyRef.current = false; setBusy(false); setTool(null); void paper.current?.flat(false); if (doc.current.done === 3 && !doc.current.own && !doc.current.locked && !told.current.locked) { told.current.locked = 1; await sleep(calm.current ? 0 : 900); await shut(); } }
  }
  /** After three hits the sample locks itself. Really: AES-256, with the password everybody uses. */
  async function shut() { try { const e = await loadEngine(), before = await current(); setBusy(true); busyRef.current = true; const made = await e.protectPdf(before, { userPassword: "password", print: "full", modify: "all", extract: true }); doc.current.locked = true; doc.current.file = asFile(made); setLock("shut"); setSays("That's it. I'm locked. AES-256. Good luck."); feel("furious", 5000); paper.current?.settle("smug"); } catch { /* it stays open, which is also fine */ } finally { setBusy(false); busyRef.current = false; } }
  async function unlock() { if (busyRef.current) return; setBusy(true); busyRef.current = true; try { const e = await loadEngine(), t0 = clock(), made = await e.unlockPdf(await current(), "password"), ms = clock() - t0; doc.current.locked = false; setLock("open"); await show(asFile(made)); feel("alarmed", 1800); setSays("You read my sticky note?!"); note("Opened the lock", "Took the password off. No guessing, it was on a sticky note.", "unlock", ms); window.setTimeout(() => setLock(""), 900); } catch (cause) { setError(explain(cause)); } finally { setBusy(false); busyRef.current = false; } }
  async function own(files: File[]) {
    const file = files[0]; if (!file || busyRef.current) return; if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") { setError("Only PDFs deserve this. For other files, look under Convert."); return; }
    busyRef.current = true; setBusy(true); setError(""); const old = { ...doc.current }; try { const e = await loadEngine(); await e.checkEditable([file]); doc.current = { file, scraps: [], count: 0, own: true, first: null, locked: false, done: 0, staples: 0 }; await show(file, true); setLock(""); setLog([]); setMine(true); say("own"); feel("alarmed"); stage.current?.scrollIntoView({ block: "nearest" }); } catch (cause) { doc.current = old; setError(explain(cause)); } finally { busyRef.current = false; setBusy(false); }
  }
  useDropAnywhere(files => void own(files), setOver);
  async function again() { doc.current = { file: await ready(), scraps: [], count: 4, own: false, first: null, locked: false, done: 0, staples: 0 }; told.current.locked = 0; setLock(""); setLog([]); setMine(false); setError(""); setTool(null); await show(doc.current.file!, true); setSays("I'm back. Did you miss me?"); paper.current?.settle("smug"); }
  async function takeHome() { save({ blob: await current(), name: doc.current.own ? doc.current.file!.name : "FINAL_final_v7_REALLY_final.pdf" }); setSaved(true); }

  // ---- hands on the paper ----
  function redraw() { const d = doc.current; if (!d.first || !paper.current) return; const c = document.createElement("canvas"); c.width = d.first.width; c.height = d.first.height; const x = c.getContext("2d")!; x.drawImage(d.first, 0, 0); ink(x, strokes.current, tool, c.width, c.height); paper.current.redraw(c); }
  function down(event: ReactPointerEvent) { warm(); if (event.button || busyRef.current || !paper.current) return; const at = paper.current.where(event.clientX, event.clientY); if (at.x < -.05 || at.x > 1.05 || at.y < -.05 || at.y > 1.05) return; if (doc.current.locked) { feel("smug"); setSays("Locked. Look around. Somebody always writes it down."); return; } const drawing = tool === "sign" || tool === "black"; if (tool === "stamp") { strokes.current = [[at]]; void perform("stamp"); return; }
    if (drawing || event.pointerType !== "touch" || at.y > .1) { event.currentTarget.setPointerCapture(event.pointerId); hand.current = { id: event.pointerId, x: event.clientX, y: event.clientY, kind: drawing ? "draw" : "poke", far: 0 }; if (drawing) strokes.current.push([at]); } }
  function move(event: ReactPointerEvent) {
    const p = paper.current, box = canvas.current?.getBoundingClientRect(); if (!p || !box) return; if (!busyRef.current) p.look((event.clientX - box.left - box.width / 2) / box.width * 2.2, (event.clientY - box.top - box.height * .4) / box.height * 2); const h = hand.current; if (!h || h.id !== event.pointerId) return;
    if (h.kind === "draw") { const s = strokes.current.at(-1)!; for (const e of event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent]) s.push(p.where(e.clientX, e.clientY)); if (tool === "sign") feel("alarmed", 300); redraw(); setDrawn(v => v + 1); return; }
    const dx = (event.clientX - h.x) / box.height * 3.2, dy = -(event.clientY - h.y) / box.height * 3.2; h.far = Math.hypot(dx, dy); if (h.far > .05) { h.kind = "pull"; p.pull({ x: Math.max(-1.3, Math.min(1.3, dx)), y: Math.max(-1.3, Math.min(1.3, dy)) }); if (h.far > .5) feel("alarmed", 300); }
  }
  function lift(event: ReactPointerEvent) { const h = hand.current; if (!h || h.id !== event.pointerId) return; hand.current = null; paper.current?.pull(null); if (h.kind === "pull" && h.far > .85 && event.type === "pointerup") void perform("tear"); else if (h.kind === "pull") setSays("Ha. Pull harder."); else if (h.kind === "poke") { say("poke"); feel("bored", 700); void paper.current?.shake(.4); } }
  function choose(act: Act) { if (busyRef.current) return; warm(); if (act === "sign" || act === "black") { if (tool === act) { void perform(act); return; } if (doc.current.locked) return void perform(act); strokes.current = []; setTool(act); void paper.current?.flat(true); redraw(); setSays(act === "sign" ? "You wouldn't." : "What are you doing with that marker?"); } else { strokes.current = []; void perform(act); } }
  // Holding the crush button squeezes slowly; letting go finishes the job.
  function squeeze() { if (busyRef.current || doc.current.locked || !paper.current || calm.current) return; warm(); feel("hurt", 4000); const start = clock(); const step = () => { const t = Math.min(.5, (clock() - start) / 2600); paper.current?.crushTo(t); if (t < .5) holding.current = requestAnimationFrame(step); }; holding.current = requestAnimationFrame(step); }
  function release(cancel: boolean) { if (!holding.current) return; cancelAnimationFrame(holding.current); holding.current = 0; if (cancel) paper.current?.crushTo(0); }

  const drawing = tool === "sign" || tool === "black";
  return <div className="rage" onPointerOver={warm}><div className="rage-main">
    <div ref={stage} className={`rage-stage ${up ? "is-up" : ""} ${drawing ? "is-drawing" : ""} ${over ? "is-over" : ""}`}>
      <div className="rage-still" aria-hidden="true"><img src="/sample/page-1.webp" width="620" height="877" alt="" fetchPriority="high" /><svg viewBox="0 0 512 300"><g className="still-eyes" fill="none" stroke="#17191b" strokeWidth="9"><circle cx="174" cy="128" r="56" fill="#fff" /><circle cx="338" cy="128" r="56" fill="#fff" /><path d="M118 118h112M282 118h112" /><path d="M128 56l92-14M292 34l92 14" strokeWidth="13" strokeLinecap="round" /><path d="M196 242c30 14 90 14 126-26" strokeWidth="11" strokeLinecap="round" /></g><path d="M165 119h38a20 20 0 0 1-38 9zM329 119h38a20 20 0 0 1-38 9z" fill="#17191b" /></svg></div>
      <canvas ref={canvas} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} />
      <p className="rage-says" aria-live="polite"><span key={says}>{says}</span></p>
      {stapler > 0 && <svg key={stapler} className="stapler" viewBox="0 0 220 120" aria-hidden="true"><path d="M20 98h176v14H20z" fill="#3a3f42" /><path d="M150 100h36v-6h-36z" fill="#c9cdc8" /><g className="stapler-arm"><path d="M22 74h170q14 0 14 14v6H22z" fill="#c9cdc8" /><path d="M14 92q-4-40 30-44l120-12q44-2 46 36v14H22z" fill="#17191b" /><path d="M54 58l104-10" stroke="#fff5" strokeWidth="6" strokeLinecap="round" /></g></svg>}
      {lock && <div className={`lock is-${lock}`}><svg viewBox="0 0 120 150" aria-hidden="true"><path className="lock-ring" d="M32 70V46a28 28 0 0 1 56 0v24" fill="none" stroke="#c9cdc8" strokeWidth="14" /><path d="M14 66h92v74H14z" fill="#ffe14d" stroke="#17191b" strokeWidth="5" /><path d="M60 92v22" stroke="#17191b" strokeWidth="12" strokeLinecap="round" /></svg>{lock === "shut" && <button className="sticky" onClick={() => void unlock()} disabled={busy}><span>password:<br />password</span><b>Type it in</b></button>}</div>}
      {over && <p className="rage-drop">Drop it. It had this coming.</p>}
    </div>
    <div className="rage-tools" role="toolbar" aria-label="What to do to the PDF">{acts.map(a => <button key={a.id} aria-pressed={drawing ? tool === a.id : undefined} className={tool === a.id ? "is-on" : ""} aria-disabled={busy || undefined} onClick={() => choose(a.id)} onPointerDown={a.id === "crush" ? squeeze : undefined} onPointerUp={a.id === "crush" ? () => release(false) : undefined} onPointerLeave={a.id === "crush" ? () => release(true) : undefined} onPointerCancel={a.id === "crush" ? () => release(true) : undefined}><Glyph id={a.glyph} size={40} /><span>{a.label}</span></button>)}</div>
    <div className="rage-line" data-drawn={drawn}>{drawing ? <><p>{tool === "sign" ? "Draw on the page. The face is fine too." : "Drag over what nobody should read."}</p><button className="button button-main" onClick={() => void perform(tool!)}>{strokes.current.length ? "Done" : "Do it for me"}</button><button className="plain" onClick={() => { strokes.current = []; redraw(); setTool(null); void paper.current?.flat(false); }}>Never mind</button></> /* eslint-disable-line react-hooks/refs */
      : <><p className="rage-info"><b>{info.name}</b> {n(info.pages, "page")}, {size(info.bytes)}{lock === "shut" ? ", locked" : ""}</p>{log.length > 0 && <button className="button button-main" onClick={() => void takeHome()} disabled={busy}>{saved ? "Saved. Again?" : "Take it home"}</button>}<button className="button" onClick={() => input.current?.click()}>Use my own PDF</button>{log.length > 0 && <button className="plain" onClick={() => void again()} disabled={busy}>Get me a new one</button>}</>}
      <input ref={input} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept=".pdf,application/pdf" onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void own(files); }} /></div>
    {error && <p className="feedback error" role="alert">{error}</p>}
    </div><div className="docket sheet torn" aria-live="polite"><div className="docket-top"><h2>What really happened</h2><p>Every hit runs the real tool on the real file.</p></div>
      {log.length ? <ol>{log.map(e => <li key={e.id}><b>{e.did}</b><span>{e.real}</span><small>{e.ms} ms, on your device. <Link href={`/tools/${e.tool}`} prefetch={false} data-keeps-work onClick={() => { const f = doc.current; if (f.own && f.file) handOver([f.file]); }}>Use this tool</Link></small></li>)}</ol> : <p className="docket-none">Nothing yet. It&apos;s still smug.</p>}
      <p className="docket-sum"><span>Bytes of it uploaded</span><b>{size(sent)}</b></p><p className="docket-small">Counted live, as this page sends things. Don&apos;t believe it? Turn off your internet after the first hit and keep hitting. <Link href="/privacy#count" prefetch={false}>How it is counted</Link></p></div>
  </div>;
}

// ---- ink ----
type Point = { x: number; y: number };
const bar = (s: Point[]) => { const xs = s.map(p => p.x), ys = s.map(p => p.y), x = Math.max(0, Math.min(...xs) - .012), y0 = Math.min(...ys), y1 = Math.max(...ys), y = Math.max(0, y0 - .014); return { x, y, w: Math.min(1, Math.max(...xs) + .012) - x, h: Math.min(1, y1 + .014) - y }; };
function ink(x: CanvasRenderingContext2D, strokes: Point[][], tool: Act | null, w: number, h: number) {
  if (tool === "black") { x.fillStyle = "#000"; for (const s of strokes) { const b = bar(s); x.fillRect(b.x * w, b.y * h, b.w * w, b.h * h); } return; }
  x.strokeStyle = "#1c3fb0"; x.lineWidth = w * .0095; x.lineCap = x.lineJoin = "round"; for (const s of strokes) { x.beginPath(); s.forEach((p, i) => i ? x.lineTo(p.x * w, p.y * h) : x.moveTo(p.x * w, p.y * h)); if (s.length === 1) x.lineTo(s[0].x * w + 1, s[0].y * h); x.stroke(); }
}
function scribble(strokes: Point[][]) {
  if (!strokes.length) strokes = [Array.from({ length: 60 }, (_, i) => { const t = i / 59; return { x: .13 + t * .38 + Math.sin(t * 34) * .022, y: .862 - Math.sin(t * 40 + 1) * .026 * (1 - t * .6) }; })];
  const all = strokes.flat(), W = 1400, H = Math.round(W * 1.4142), x0 = Math.max(0, Math.min(...all.map(p => p.x)) - .01), y0 = Math.max(0, Math.min(...all.map(p => p.y)) - .01), x1 = Math.min(1, Math.max(...all.map(p => p.x)) + .01), y1 = Math.min(1, Math.max(...all.map(p => p.y)) + .01); const c = document.createElement("canvas"); c.width = Math.max(2, Math.round((x1 - x0) * W)); c.height = Math.max(2, Math.round((y1 - y0) * H)); const x = c.getContext("2d")!; x.translate(-x0 * W, -y0 * H); ink(x, strokes, "sign", W, H); return { url: c.toDataURL("image/png"), x: x0, y: y0, w: x1 - x0 };
}
function staplesOn(page: HTMLCanvasElement, count: number) { const x = page.getContext("2d")!, w = page.width; for (let i = 0; i < count; i++) { x.save(); x.translate(w * (.1 + i * .07), w * (.045 + i * .02)); x.rotate(-.5 + i * .3); x.strokeStyle = "#0004"; x.lineWidth = w * .008; x.beginPath(); x.moveTo(0, w * .006); x.lineTo(w * .07, w * .006); x.stroke(); x.strokeStyle = "#8d9498"; x.lineWidth = w * .0065; x.beginPath(); x.moveTo(0, 0); x.lineTo(w * .07, 0); x.stroke(); x.strokeStyle = "#e8ecee"; x.lineWidth = w * .002; x.beginPath(); x.moveTo(0, -w * .0015); x.lineTo(w * .07, -w * .0015); x.stroke(); x.restore(); } }
