"use client";
import { useState } from "react";
import { loadEngine, save, warmUp } from "@/lib/engine";

/** The complaints department. It answers with a PDF, because of course it does. Nothing is sent anywhere. */
export default function Complaint() {
  const [text, setText] = useState(""), [state, setState] = useState<"" | "busy" | "done" | "error">("");
  async function file() {
    setState("busy"); try { const e = await loadEngine(); const words = text.trim() || "I would like to complain about everything."; const made = await e.markdownToPdf(`# Official complaint\n\nTo: the Department of Portable Documents\n\nDate: ${new Date().toLocaleDateString("en", { dateStyle: "long" })}\n\n---\n\n${words}\n\n---\n\n## For office use only\n\n- [x] Received\n- [x] Printed, to be sure\n- [ ] Read\n- [ ] Cared about\n\nPlease expect a reply within 14 to 700 working days. It will be a PDF.`, []);
      const { PDFDocument } = await import("pdf-lib"); const pages = (await PDFDocument.load(await made.blob.arrayBuffer())).getPageCount(); const f = new File([made.blob], "complaint.pdf", { type: "application/pdf" }), plan = await e.appendPagePlan([f]); const stamped = await e.exportStudio([f], plan, [{ id: "s", pageId: plan[pages - 1].id, type: "watermark", text: "NOTED", color: "#d4301c", fontSize: 64, x: 50, top: 78, width: 50, height: 9, rotation: -16, opacity: .8 }]);
      save({ blob: stamped.blob, name: "official-complaint.pdf" }); setState("done"); } catch { setState("error"); }
  }
  return <form className="complaint sheet" onFocus={warmUp} onSubmit={event => { event.preventDefault(); void file(); }}><h2>Complaints department</h2><label htmlFor="complaint">What did a PDF do to you?</label><textarea id="complaint" rows={5} value={text} onChange={event => { setText(event.target.value); setState(""); }} placeholder="It asked for my name on every page." /><div className="complaint-row"><button className="button button-main" disabled={state === "busy"}>{state === "busy" ? "Stamping..." : "File it"}</button><p role="status">{state === "done" ? "Filed. We made it a PDF. Sorry." : state === "error" ? "The department is closed. Try again." : "It stays on your device. Nobody will read it."}</p></div></form>;
}
