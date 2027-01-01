"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import Glyph from "@/components/Glyph";
import { handOver, save, size } from "@/lib/engine";
import type { Made } from "@/lib/pdf-types";

const AFTER: Record<string, [string, string][]> = { default: [["compress", "Squash it"], ["sign", "Sign it"], ["protect", "Lock it"]], merge: [["compress", "Squash it"], ["page-numbers", "Number it"], ["sign", "Sign it"]], compress: [["split", "Split it"], ["protect", "Lock it"], ["sign", "Sign it"]], ocr: [["pdf-to-text", "Get the words"], ["pdf-to-word", "Make it Word"], ["compress", "Squash it"]], "scan-to-pdf": [["ocr", "Make it searchable"], ["compress", "Squash it"], ["sign", "Sign it"]], "images-to-pdf": [["compress", "Squash it"], ["resize", "Make it A4"], ["ocr", "Make it searchable"]] };

/** The finished file. It has already been saved once; from here it can be saved again, shared, or taken straight to the next tool. */
export default function Done({ made, tool }: { made: Made; tool: string }) {
  const box = useRef<HTMLDivElement>(null); const isPdf = made.name.endsWith(".pdf"); const file = () => new File([made.blob], made.name, { type: made.blob.type });
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [made]);
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare && navigator.canShare({ files: [file()] });
  return <div className="done" ref={box} role="status">
    <span className="stamp" aria-hidden="true">Done</span>
    <p className="done-name"><b>{made.name}</b><span>{size(made.blob.size)}, saved to your downloads</span></p>{made.said && <p className="done-said">{made.said}</p>}
    <div className="done-row"><button className="button" onClick={() => save(made)}>Save again</button>{canShare && <button className="button" onClick={() => void navigator.share({ files: [file()] }).catch(() => undefined)}>Share</button>}
      {isPdf && (AFTER[tool] ?? AFTER.default).filter(([id]) => id !== tool).map(([id, label]) => <Link key={id} href={`/tools/${id}`} prefetch={false} className="button done-next" onClick={() => handOver([file()])}><Glyph id={id} size={26} />{label}</Link>)}</div>
  </div>;
}
