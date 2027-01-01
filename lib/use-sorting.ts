"use client";
import { useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

/**
 * Drag cards into a new order with a mouse, a pen or a finger. With a finger only the grip drags, so the page can still scroll.
 * Cards need data-sort={index}. The others slide out of the way.
 */
export function useSorting(move: (from: number, to: number) => void) {
  const board = useRef<HTMLDivElement>(null); const places = useRef(new Map<Element, DOMRect>());
  useLayoutEffect(() => { // cards that ended up somewhere else slide there
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; const next = new Map<Element, DOMRect>();
    for (const card of board.current?.querySelectorAll("[data-sort]") ?? []) { const now = card.getBoundingClientRect(), was = places.current.get(card); next.set(card, now); if (!calm && was && !card.classList.contains("is-held")) { const dx = was.left - now.left, dy = was.top - now.top; if ((dx || dy) && Math.hypot(dx, dy) < 900) card.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" }); } }
    places.current = next;
  });
  function hold(event: ReactPointerEvent<HTMLElement>, index: number) {
    const target = event.target as HTMLElement, grip = target.closest("[data-grip]"); if (event.button || (!grip && (event.pointerType === "touch" || target.closest(".page-tools button,input,label,a")))) return;
    const card = event.currentTarget, id = event.pointerId; let at = index, x = event.clientX, y = event.clientY, moved = false; if (grip) event.preventDefault();
    const still = (e: TouchEvent) => e.preventDefault(); 
    const slide = (e: PointerEvent) => { if (e.pointerId !== id) return; if (!moved && Math.hypot(e.clientX - x, e.clientY - y) < 6) return; if (!moved) { moved = true; card.classList.add("is-held"); document.body.classList.add("is-sorting"); }
      card.style.transform = `translate(${e.clientX - x}px,${e.clientY - y}px) rotate(2deg) scale(1.03)`; if (e.clientY > innerHeight - 110) scrollBy(0, 12); else if (e.clientY < 90) scrollBy(0, -12);
      const area = board.current!.getBoundingClientRect(), hx = e.clientX - area.left + board.current!.offsetLeft, hy = e.clientY - area.top + board.current!.offsetTop; // places in the layout, so cards still sliding don't count twice
      const over = [...board.current!.querySelectorAll<HTMLElement>("[data-sort]")].find(el => hx > el.offsetLeft && hx < el.offsetLeft + el.offsetWidth && hy > el.offsetTop && hy < el.offsetTop + el.offsetHeight); const to = over && over !== card ? Number(over.dataset.sort) : at;
      if (over && to !== at) { const before = card.offsetLeft, top = card.offsetTop; move(at, to); at = to; requestAnimationFrame(() => { x += card.offsetLeft - before; y += card.offsetTop - top; card.style.transform = `translate(${e.clientX - x}px,${e.clientY - y}px) rotate(2deg) scale(1.03)`; }); } };
    const end = (e: PointerEvent) => { if (e.pointerId !== id) return; window.removeEventListener("touchmove", still); window.removeEventListener("pointermove", slide); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end); card.classList.remove("is-held"); document.body.classList.remove("is-sorting"); card.style.transform = ""; if (moved) { const stop = (click: Event) => { if (!board.current?.contains(click.target as Node)) return; click.stopPropagation(); click.preventDefault(); }; window.addEventListener("click", stop, { capture: true }); window.setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 60); } };
    if (event.pointerType === "touch") window.addEventListener("touchmove", still, { passive: false }); window.addEventListener("pointermove", slide); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
  }
  return { board, hold };
}
