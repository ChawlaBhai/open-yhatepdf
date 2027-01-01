/** The PDF itself. `mood` changes with what is being done to it. */
export type Mood = "smug" | "alarmed" | "sorry";
export default function Smug({ mood = "smug", size = 96 }: { mood?: Mood; size?: number }) {
  return <svg className={`smug smug-${mood}`} viewBox="0 0 96 120" width={size} height={size * 1.25} aria-hidden="true" focusable="false">
    <path className="smug-sheet" d="M6 4h66l18 18v94H6z" /><path className="smug-fold" d="M72 4v18h18z" />
    <path className="smug-lines" d="M18 92h60M18 100h52M18 108h34" />
    <g className="smug-eyes"><circle cx="33" cy="46" r="11" /><circle cx="61" cy="46" r="11" /><circle className="smug-pupil" cx="36" cy="48" r="4.5" /><circle className="smug-pupil" cx="64" cy="48" r="4.5" /></g>
    {mood === "smug" && <><path className="smug-lid" d="M20 34h26v11H20zM48 34h26v11H48z" /><path className="smug-ink" d="M21 45h24M49 45h24M23 31l20-2M51 26l20 4M36 72c9 5 20 3 27-6" /></>}
    {mood === "alarmed" && <path className="smug-ink" d="M22 30l18-5M54 25l18 5M40 74a8 7 0 0 1 16 0 8 7 0 0 1-16 0" />}
    {mood === "sorry" && <path className="smug-ink" d="M22 28l17-6M55 22l17 6M36 74c8-7 16-7 24 0" />}
  </svg>;
}
