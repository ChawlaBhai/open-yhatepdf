"use client";
import { useSent } from "@/components/Meter";
import { size } from "@/lib/engine";
/** The upload counter with its working shown. */
export default function SentLog() { const { sent, log } = useSent(); return <div className="sentlog"><p><span>Bytes sent since you opened this page</span><b>{size(sent)}</b></p>{log.length > 0 && <ul>{log.map((l, i) => <li key={i}>{l.how}, {size(l.bytes)}, to {l.to.split("?")[0]}</li>)}</ul>}</div>; }
