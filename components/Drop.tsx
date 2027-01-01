"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Smug from "@/components/Smug";
import { warmUp } from "@/lib/engine";

/**
 * Where files come in: press, drop anywhere on the page, or paste. The engine starts loading at the first sign of a file,
 * so it is usually ready before the file picker closes.
 */
export default function Drop({ accept, multiple = false, onFiles, what, button, children, extra }: { accept: string; multiple?: boolean; onFiles: (files: File[]) => void; what: string; button: string; children?: ReactNode; extra?: ReactNode }) {
  const input = useRef<HTMLInputElement>(null); const [over, setOver] = useState(false);
  useDropAnywhere(onFiles, setOver);
  return <div className={`drop ${over ? "is-over" : ""}`} onPointerEnter={warmUp} onFocus={warmUp} onClick={event => { if (event.target instanceof Element && !event.target.closest("button,a,input")) input.current?.click(); }}>
    <input ref={input} className="sr-only" tabIndex={-1} aria-hidden="true" type="file" accept={accept} multiple={multiple} onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) onFiles(files); }} />
    <Smug mood={over ? "alarmed" : "smug"} size={84} />
    <div className="drop-words"><button className="button button-main drop-button" onClick={() => input.current?.click()}>{button}</button><p>{over ? "Let go." : <>or drop {what} anywhere on this page. Pasting works too.</>}</p>{children}</div>
    {extra}
  </div>;
}
/** Files dropped or pasted anywhere on the page. Without this, a near miss makes the browser open the file and leave the page. */
export function useDropAnywhere(onFiles: (files: File[]) => void, setOver: (over: boolean) => void) {
  const latest = useRef(onFiles); useEffect(() => { latest.current = onFiles; });
  useEffect(() => {
    let depth = 0; const has = (event: DragEvent) => event.dataTransfer?.types.includes("Files");
    const enter = (event: DragEvent) => { if (!has(event)) return; depth++; setOver(true); warmUp(); }, leave = (event: DragEvent) => { if (has(event) && --depth <= 0) { depth = 0; setOver(false); } }, over = (event: DragEvent) => { if (has(event)) event.preventDefault(); };
    const drop = (event: DragEvent) => { if (!has(event)) return; event.preventDefault(); depth = 0; setOver(false); const files = Array.from(event.dataTransfer?.files ?? []); if (files.length) latest.current(files); };
    const paste = (event: ClipboardEvent) => { const files = Array.from(event.clipboardData?.files ?? []); if (files.length) { event.preventDefault(); latest.current(files); } };
    window.addEventListener("dragenter", enter); window.addEventListener("dragleave", leave); window.addEventListener("dragover", over); window.addEventListener("drop", drop); window.addEventListener("paste", paste);
    return () => { window.removeEventListener("dragenter", enter); window.removeEventListener("dragleave", leave); window.removeEventListener("dragover", over); window.removeEventListener("drop", drop); window.removeEventListener("paste", paste); };
  }, [setOver]);
}
