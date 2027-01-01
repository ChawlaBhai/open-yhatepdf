"use client";
import { useState } from "react";
import { aimed } from "@/lib/tools";

/** Hides what doesn't match. The list itself is plain HTML, so it is there without this. */
export default function ToolFilter() {
  const [left, setLeft] = useState<number | null>(null);
  function filter(value: string) { const words = value.toLowerCase().trim().split(/\s+/).filter(Boolean); const exact = aimed(value); let n = 0; document.querySelectorAll<HTMLElement>("[data-tool-item]").forEach(item => { const hit = exact ? exact.includes(item.dataset.toolId!) : words.every(w => item.dataset.toolItem!.includes(w)); item.hidden = !hit; if (hit) n++; }); document.querySelectorAll<HTMLElement>("[data-drawer]").forEach(d => { d.hidden = !d.querySelector("[data-tool-item]:not([hidden])"); }); setLeft(words.length ? n : null); }
  return <div className="filter"><label htmlFor="filter">What do you need done?</label><input id="filter" type="search" onChange={event => filter(event.target.value)} placeholder="join, password, too big..." /><p role="status">{left === null ? "" : left === 0 ? "Nothing by that name. Try a plainer word, like join, smaller or sign." : `${left} ${left === 1 ? "tool" : "tools"}`}</p></div>;
}
