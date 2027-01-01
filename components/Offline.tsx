"use client";
import { useEffect } from "react";
import { prepare, warmUp } from "@/lib/engine";

/**
 * Starts the service worker (public/sw.js), which keeps the pages and engines this browser has fetched, so they work with the network off.
 * The build's name is in the worker's address: a new build is a new worker with an empty cache, and the old one is thrown out.
 */
export default function Offline() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker, origin = location.origin + "/";
    // What this page loaded before the worker was in charge never passed through it. Tell it, so it keeps those too:
    // everything so far when it takes over, and after that whatever else finishes loading. It skips what it already has.
    const tell = (names: string[]) => { const list = names.filter(name => name.startsWith(origin)); if (list.length) sw.controller?.postMessage({ keep: list }); };
    const all = () => tell([location.href.split("#")[0], ...performance.getEntriesByType("resource").map(entry => entry.name)]);
    const watch = "PerformanceObserver" in window ? new PerformanceObserver(list => tell(list.getEntries().map(entry => entry.name))) : null;
    try { watch?.observe({ type: "resource" }); } catch { /* an old browser: the list at takeover has to do */ }
    sw.addEventListener("controllerchange", all);
    sw.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD ?? "dev"}`).then(() => sw.ready).then(all).catch(() => undefined);
    return () => { sw.removeEventListener("controllerchange", all); watch?.disconnect(); };
  }, []);
  return null;
}

/**
 * On a tool's page: fetch that tool's engine in a quiet moment, so it works later without a connection even if no file was loaded this time.
 * Not when the browser is saving data, and not the 7 MB scan reader, which waits for a real scan.
 */
export function KeepTool({ tool }: { tool: string }) {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const run = () => { prepare(tool, false); if (!/^(create-pdf|scan-to-pdf|images-to-pdf|(markdown|csv|html|word|excel|powerpoint)-to-pdf)$/.test(tool)) warmUp(); };
    if ("requestIdleCallback" in window) { const id = requestIdleCallback(run, { timeout: 5000 }); return () => cancelIdleCallback(id); }
    const timer = setTimeout(run, 2500); return () => clearTimeout(timer);
  }, [tool]);
  return null;
}
