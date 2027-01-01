export default function BrandMark({ className = "" }: { className?: string }) {
  return <span className={`brand-mark ${className}`}>
    <span className="sr-only">yHatePDF: why hate PDF?</span>
    <span aria-hidden="true">WHY</span>
    <span className="brand-hate" aria-hidden="true">HATE<svg viewBox="0 0 100 38" preserveAspectRatio="none" focusable="false"><path d="M1 27 17 8l6 21L43 6l5 24L68 7l5 21L97 10" /></svg></span>
    <span aria-hidden="true">PDF?</span>
  </span>;
}
