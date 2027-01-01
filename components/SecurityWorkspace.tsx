"use client";
import { useEffect, useState } from "react";
import Done from "@/components/Done";
import Drop from "@/components/Drop";
import { explain, intoView, loadEngine, prepare, save, size, takeOver } from "@/lib/engine";
import type { Made } from "@/lib/pdf-types";
import { useLeaveGuard } from "@/lib/use-leave-guard";

export default function SecurityWorkspace({ mode }: { mode: "protect" | "unlock" }) {
  const protect = mode === "protect"; const [file, setFile] = useState<File | null>(null), [password, setPassword] = useState(""), [again, setAgain] = useState(""), [owner, setOwner] = useState(""), [show, setShow] = useState(false), [print, setPrint] = useState<"full" | "low" | "none">("full"), [modify, setModify] = useState<"all" | "annotate" | "form" | "assembly" | "none">("all"), [extract, setExtract] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(""), [made, setMade] = useState<Made | null>(null);
  const choose = (files: File[]) => { const next = files[0]; setMade(null); if (!next) return; if (!/\.pdf$/i.test(next.name) && next.type !== "application/pdf") { setError(`${next.name} is not a PDF.`); return; } setError(""); setFile(next); prepare("protect"); };
  useEffect(() => { const files = takeOver(); if (!files.length) return; const timer = window.setTimeout(() => choose(files), 0); return () => clearTimeout(timer); }, []);
  useLeaveGuard(!!file && !made);
  async function run() {
    if (!file) return; setBusy(true); setError(""); setMade(null);
    try { if (!password) throw new Error("Type a password first."); if (protect && password !== again) throw new Error("The two passwords are not the same."); if (protect && password.length < 6) throw new Error("Make the password 6 letters or longer. Short ones are guessed in seconds."); const e = await loadEngine(); const result = protect ? await e.protectPdf(file, { userPassword: password, ownerPassword: owner, print, modify, extract }) : await e.unlockPdf(file, password); save(result); setMade(result); }
    catch (cause) { setError(explain(cause)); } finally { setBusy(false); }
  }
  const type = show ? "text" : "password";
  if (!file) return <div className="desk"><Drop accept=".pdf,application/pdf" onFiles={choose} what="a PDF" button={protect ? "Choose a PDF to lock" : "Choose the locked PDF"} />{error && <p ref={intoView} className="feedback error" role="alert">{error}</p>}</div>;
  return <form className="desk has-file" onSubmit={event => { event.preventDefault(); void run(); }}>
    <div className="mine"><p><b>{file.name}</b><span>{size(file.size)}</span></p><button type="button" className="plain" onClick={() => { setFile(null); setPassword(""); setAgain(""); setOwner(""); setMade(null); setError(""); }}>Start over</button></div>
    <div className="sheet locks"><label>{protect ? "Password" : "The password it has now"}<input autoFocus type={type} value={password} onChange={event => setPassword(event.target.value)} autoComplete={protect ? "new-password" : "off"} /></label>{protect && <label>The same again<input type={type} value={again} onChange={event => setAgain(event.target.value)} autoComplete="new-password" /></label>}<label className="tick"><input type="checkbox" checked={show} onChange={event => setShow(event.target.checked)} /><span>Show what I type</span></label>
      {protect && <details><summary>Limits for people who have the password</summary><div className="limits"><label>Printing<select value={print} onChange={event => setPrint(event.target.value as typeof print)}><option value="full">Allowed</option><option value="low">Low quality only</option><option value="none">Not allowed</option></select></label><label>Changing<select value={modify} onChange={event => setModify(event.target.value as typeof modify)}><option value="all">Allowed</option><option value="annotate">Notes and forms only</option><option value="form">Forms only</option><option value="assembly">Moving pages only</option><option value="none">Not allowed</option></select></label><label className="tick"><input type="checkbox" checked={extract} onChange={event => setExtract(event.target.checked)} /><span>Copying text is allowed</span></label><label>Owner password, to lift the limits later<input type={type} value={owner} onChange={event => setOwner(event.target.value)} autoComplete="new-password" placeholder="Empty: a random one, thrown away" /></label></div></details>}</div>
    {error && <p ref={intoView} className="feedback error" role="alert">{error}</p>}{made && <Done made={made} tool={mode} />}
    <div className="gobar"><button className="button button-main security-export" disabled={busy}>{busy ? <><i className="working" aria-hidden="true" />Working...</> : protect ? "Lock it" : "Open the lock"}</button></div>
  </form>;
}
