"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import "@/lib/use-leave-guard"; // on every page from the start, so its back-button listener is in place before the router's

const Search = dynamic(() => import("@/components/Search"), { ssr: false });

/** Search and the light switch. The search list itself is only fetched when somebody opens it. */
export default function HeaderButtons() {
  const [open, setOpen] = useState(false); const [dark, setDark] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDark(document.documentElement.classList.contains("dark")));
    const key = (event: KeyboardEvent) => { const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((event.target as HTMLElement).tagName); if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" || event.key === "/" && !typing) { event.preventDefault(); setOpen(true); } };
    window.addEventListener("keydown", key); return () => { cancelAnimationFrame(frame); window.removeEventListener("keydown", key); };
  }, []);
  function flip() { const next = !dark; setDark(next); document.documentElement.classList.toggle("dark", next); try { localStorage.setItem("yhatepdf_theme", next ? "dark" : "light"); } catch { /* private windows */ } }
  return <>
    <button className="head-button" onClick={() => setOpen(true)} aria-label="Search the tools"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg><span className="head-word">Find a tool</span></button>
    <button className="head-button" onClick={flip} aria-pressed={dark} aria-label="Lights off"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 18h6M10 21h4M8 14.500a6 6 0 1 1 8 0c-.7.7-1 1.2-1 2H9c0-.8-.3-1.3-1-2z" /></svg></button>
    {open && <Search close={() => setOpen(false)} />}
  </>;
}
