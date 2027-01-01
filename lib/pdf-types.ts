/** Shapes shared by the pages and the engine. Types only, so importing this costs nothing. */
export type PagePlanItem = { id: string; fileIndex: number; pageIndex: number; rotation: number };
export type PdfPageInfo = { fileIndex: number; pageIndex: number; thumbnail: string; width: number; height: number };
export type PlacedSignature = { id: string; pageId: string; image: string; label: string; x: number; top: number; width: number; rotation: number; opacity: number };
export type ExportOptions = { text?: string; secondaryText?: string; position?: "top" | "bottom"; margin?: number; paper?: "A4" | "Letter" | "A5"; opacity?: number; selectedIds?: string[] };
export type StudioObject = {
  id: string; pageId: string;
  type: "text" | "image" | "signature" | "watermark" | "highlight" | "shape" | "redaction";
  /** All in per cent of the page as it is read. */
  x: number; top: number; width: number; height: number;
  /** Clockwise, around the middle. */
  rotation: number; opacity: number;
  text?: string; image?: string; color?: string; fontSize?: number; allPages?: boolean;
};
export type CompressLevel = "gentle" | "normal" | "hard" | "pictures";
/** A finished file, not yet saved. `said` is what the tool wants to tell you about it. */
export type Made = { blob: Blob; name: string; said?: string };
export type Say = (message: string) => void;
