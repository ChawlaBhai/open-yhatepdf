"use client";
import { useEffect, useState } from "react";
import type { Sent } from "@/lib/uploads";
import { size } from "@/lib/engine";

export function useSent() { const [now, setNow] = useState<Sent>({ sent: 0, log: [] }); useEffect(() => { const read = () => window.__sent && setNow({ ...window.__sent, log: [...window.__sent.log] }); const frame = requestAnimationFrame(read); window.addEventListener("sent", read); return () => { cancelAnimationFrame(frame); window.removeEventListener("sent", read); }; }, []); return now; }
/** Bytes this page has sent anywhere since it opened, counted as they leave. See lib/uploads.ts. */
export default function Meter() { const { sent } = useSent(); return <a className="meter" href="/privacy#count" title="How this is counted">Uploaded so far: <b>{size(sent)}</b></a>; }
