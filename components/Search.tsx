"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Glyph from "@/components/Glyph";
import { findTools } from "@/lib/tools";
import { mayLeave } from "@/lib/use-leave-guard";

export default function Search({ close }: { close: () => void }) {
  const [query, setQuery] = useState(""); const [at, setAt] = useState(0); const box = useRef<HTMLDialogElement>(null); const router = useRouter(); const found = findTools(query);
  useEffect(() => { const dialog = box.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  const go = (route: string) => { if (!mayLeave()) return; close(); router.push(route); };
  function keys(event: React.KeyboardEvent) { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); const next = (at + (event.key === "ArrowDown" ? 1 : -1) + found.length) % Math.max(1, found.length); setAt(next); box.current?.querySelectorAll("li")[next]?.scrollIntoView({ block: "nearest" }); } if (event.key === "Enter" && found[at]) { event.preventDefault(); go(found[at].route); } }
  return <dialog ref={box} className="search" aria-label="Find a tool" onClose={close} onClick={event => event.target === box.current && close()}>
    <div className="search-top"><input autoFocus type="search" role="combobox" aria-expanded="true" aria-controls="search-list" aria-activedescendant={found[at] ? `found-${found[at].id}` : undefined} value={query} onChange={event => { setQuery(event.target.value); setAt(0); }} onKeyDown={keys} placeholder="join, password, too big..." aria-label="What do you need done?" /><button onClick={close}>Close</button></div>
    <ul id="search-list" role="listbox" aria-label="Tools">{found.map((tool, i) => <li key={tool.id} id={`found-${tool.id}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => go(tool.route)}><Glyph id={tool.id} size={38} /><span><b>{tool.name}</b><small>{tool.description}</small></span></li>)}</ul>
    {!found.length && <p className="search-none">Nothing by that name. Try a plainer word, like join, smaller or sign.</p>}
  </dialog>;
}
