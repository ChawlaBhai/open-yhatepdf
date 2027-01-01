import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import HeaderButtons from "@/components/HeaderButtons";
import { support, supportLink } from "@/lib/site";
import { toolById, tools } from "@/lib/tools";

const popular = ["merge", "split", "compress", "sign", "pdf-to-jpg", "images-to-pdf"].map(id => toolById(id)!);

export default function AppShell({ children }: { children: React.ReactNode }) {
  return <>
    <a className="skip" href="#main">Skip to the page</a>
    <header className="head">
      <Link href="/" className="head-logo" aria-label="yHatePDF, home"><BrandMark /></Link>
      <nav className="head-nav" aria-label="Main">
        <Link href="/tools" prefetch={false}>All {tools.length} tools</Link><Link href="/tools/studio" prefetch={false}>Studio</Link><Link href="/extension" prefetch={false}>Extension</Link><Link href="/about" prefetch={false}>About</Link>
      </nav>
      <div className="head-buttons"><HeaderButtons /></div>
    </header>
    {children}
    <footer className="foot"><div className="foot-paper">
      <div className="foot-first"><BrandMark /><p>PDFs were never the problem. Bad PDF tools were.</p><p className="foot-offline">Works with the internet off, once you&apos;ve opened a tool. Go on, pull the plug.</p></div>
      <nav aria-label="Popular tools"><h2>Most hated jobs</h2>{popular.map(tool => <Link key={tool.id} href={tool.route} prefetch={false}>{tool.name}</Link>)}</nav>
      <nav aria-label="The site"><h2>The rest</h2><Link href="/tools" prefetch={false}>All {tools.length} tools</Link><Link href="/tools/studio" prefetch={false}>PDF Studio</Link><Link href="/extension" prefetch={false}>Chrome extension</Link></nav>
      <nav aria-label="About"><h2>The small print</h2><Link href="/about" prefetch={false}>About</Link><Link href="/privacy" prefetch={false}>Privacy</Link></nav>
      {support && <p className="foot-last"><span>Something broke? <a href={supportLink}>{support}</a></span></p>}
    </div></footer>
  </>;
}
