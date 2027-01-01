"use client";
import { useEffect } from "react";

/**
 * Asks before unsaved work is thrown away. Files live in this tab and nowhere else, so leaving by accident loses them for good.
 * It speaks only while `unsaved` is true: something was loaded or changed, and the result has not been downloaded yet.
 * It covers closing and reloading the tab, links inside the site, the search box, and the back and forward buttons.
 * A link that takes the work along to the next tool says so with data-keeps-work and is let through.
 */
const QUESTION = "Leave this page? What you loaded here isn't saved yet, and nobody else has a copy. That was the point.";
type Nav = { currentEntry?: { index: number } | null; addEventListener(type: "navigate", listener: (event: NavEvent) => void): void };
type NavEvent = { navigationType: string; cancelable: boolean; hashChange: boolean; destination: { sameDocument: boolean }; preventDefault(): void };

/** How many tools hold unsaved work right now (one, or none), and where that was when it began. */
let open = 0, here = "", began: number | undefined, leaving = false, undoing = false;
const page = () => location.pathname + location.search, nav = () => (window as { navigation?: Nav }).navigation;
const yes = () => { leaving = true; window.setTimeout(() => { leaving = false; }, 2000); return true; };
/** For navigation done in code, like the search box: false means stay. */
export const mayLeave = () => !open || (window.confirm(QUESTION) && yes());

// Back and forward. Where the browser lets us, the step is stopped before it happens.
function step(event: NavEvent) { if (!open || leaving || event.navigationType !== "traverse" || !event.cancelable || event.hashChange || !event.destination.sameDocument) return; if (window.confirm(QUESTION)) yes(); else event.preventDefault(); }
// Where it doesn't, the step has already happened: keep it from the router, and step back again.
function pop(event: PopStateEvent) {
  if (undoing) { undoing = false; event.stopImmediatePropagation(); return; }
  if (!open || leaving || page() === here) return; if (window.confirm(QUESTION)) { yes(); return; }
  event.stopImmediatePropagation(); undoing = true; window.setTimeout(() => { undoing = false; }, 1500); const now = nav()?.currentEntry?.index; history.go(began !== undefined && now !== undefined && now !== began ? began - now : 1);
}
// These two listen from the moment the site starts, which is before the router does. The router redraws the page the instant it hears
// of a step back, and a listener that came later would never get its turn. (components/HeaderButtons.tsx loads this file on every page.)
if (typeof window !== "undefined") { window.addEventListener("popstate", pop, true); nav()?.addEventListener("navigate", step); }

export function useLeaveGuard(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    open++; here = page(); began = nav()?.currentEntry?.index;
    // Closing, reloading, typing another address: the browser asks in its own words.
    const unload = (event: BeforeUnloadEvent) => { if (leaving) return; event.preventDefault(); event.returnValue = ""; };
    // Links inside the site change the page without unloading it, so the browser would say nothing.
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null; if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download") || link.hasAttribute("data-keeps-work")) return;
      const to = new URL(link.href, location.href); if (to.origin !== location.origin || to.pathname + to.search === here) return; // another site unloads the page and gets the question above; a jump within the page loses nothing
      if (window.confirm(QUESTION)) yes(); else { event.preventDefault(); event.stopPropagation(); }
    };
    window.addEventListener("beforeunload", unload); window.addEventListener("click", click, true);
    return () => { open--; window.removeEventListener("beforeunload", unload); window.removeEventListener("click", click, true); };
  }, [unsaved]);
}
