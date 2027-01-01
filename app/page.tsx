import Link from "next/link";
import Complaint from "@/components/home/Complaint";
import Rage from "@/components/home/Rage";
import ToolList from "@/components/ToolList";
import { tools } from "@/lib/tools";

const quick: [string, string][] = [["merge", "Merge"], ["split", "Split"], ["compress", "Compress"], ["sign", "Sign"], ["pdf-to-jpg", "To JPG"], ["images-to-pdf", "From photos"]];
const limits: [string, string][] = [
  ["It won't copy the look of an Office file.", "Word and Excel come across as words and tables. PDF to PowerPoint gives you slides as pictures."],
  ["It reads scans in English and Hindi only.", "Other languages stay pictures for now."],
  ["Signatures are ink, not certificates.", "They look signed. No authority vouches for them."],
  ["Blacked out pages become pictures.", "That's how the words under the bar are really gone."],
  ["It can't rewrite what's already printed.", "You can cover it and write over it. So can everybody else, whatever they charge."],
  ["It won't guess a password.", "If you know it, the lock comes off. If you don't, it stays on."],
];
export default function Home() {
  return <main id="main" className="home">
    <div className="home-top">
      <div className="home-words"><h1>Everybody hates PDFs. Take it out on this one.</h1><p>{tools.length} free PDF tools, in your browser. Your files never leave your device. <i>Break this one to see.</i></p></div>
      <nav className="quick" aria-label="Go straight to a tool"><span>Here to get something done?</span><ul>{quick.map(([id, label]) => <li key={id}><Link href={`/tools/${id}`} prefetch={false}>{label}</Link></li>)}<li><Link href="/tools" prefetch={false}>All {tools.length}</Link></li></ul></nav>
      <Rage />
    </div>
    <section id="tools" className="home-tools"><h2>{tools.length} ways to get even</h2><p>Open one, do the job, close the tab. No account, no watermark, no &quot;3 free tasks a day&quot;.</p><ToolList /></section>
    <section className="home-studio sheet torn"><div><h2>More than one thing to fix?</h2><p>PDF Studio takes several files at once. Mix their pages, write on them, sign, highlight, black things out, then save one PDF.</p><Link className="button button-main" href="/tools/studio" prefetch={false}>Open the Studio</Link></div><div><h2>What it can&apos;t do</h2><dl>{limits.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></div></section>
    <section className="home-complain"><Complaint /></section>
  </main>;
}
