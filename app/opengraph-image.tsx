import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A smug PDF on a red cutting mat. Everybody hates PDFs. Take it out on this one.";
const face = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 120"><path d="M6 4h66l18 18v94H6z" fill="#fff" stroke="#17191b" stroke-width="2.4" stroke-linejoin="round"/><path d="M72 4v18h18z" fill="#dfe3de" stroke="#17191b" stroke-width="2.4" stroke-linejoin="round"/><path d="M18 92h60M18 100h52M18 108h34" stroke="#b9bfba" stroke-width="3" fill="none"/><g fill="none" stroke="#17191b" stroke-width="2.6" stroke-linecap="round"><circle cx="33" cy="46" r="11"/><circle cx="61" cy="46" r="11"/><path d="M22 45h22M50 45h22M23 31l20-2M51 26l20 4M36 72c9 5 20 3 27-6"/></g><path d="M31 46h10a5 5 0 0 1-10 2zM59 46h10a5 5 0 0 1-10 2z" fill="#17191b"/></svg>`;
export default async function OpenGraphImage() {
  const [heavy, plain] = await Promise.all([900, 600].map(weight => readFile(path.join(process.cwd(), `app/fonts/og-${weight}.ttf`))));
  const lines = "linear-gradient(#ffffff26 2px, transparent 2px), linear-gradient(90deg, #ffffff26 2px, transparent 2px)";
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", fontFamily: "Archivo", fontWeight: 600, color: "#fff", background: "#ad2318", backgroundImage: lines, backgroundSize: "60px 60px", padding: "56px 64px", justifyContent: "space-between", alignItems: "center" }}>
    <div style={{ display: "flex", flexDirection: "column", width: 690 }}><span style={{ fontSize: 80, lineHeight: 1.02, fontWeight: 900, letterSpacing: -3 }}>Everybody hates PDFs. Take it out on this one.</span><span style={{ fontSize: 32, marginTop: 30, lineHeight: 1.35 }}>52 free tools in your browser. Nothing is uploaded.</span><span style={{ marginTop: 38, alignSelf: "flex-start", background: "#ffe14d", color: "#111", padding: "12px 24px", fontSize: 32, fontWeight: 900 }}>Open a tool</span></div>
    <img alt="" width={350} height={438} src={`data:image/svg+xml;base64,${Buffer.from(face).toString("base64")}`} style={{ transform: "rotate(5deg)" }} />
  </div>, { ...size, fonts: [{ name: "Archivo", data: heavy, weight: 900 }, { name: "Archivo", data: plain, weight: 600 }] });
}
