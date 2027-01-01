import Link from "next/link";
import Smug from "@/components/Smug";
import { pageMeta, support, supportLink } from "@/lib/site";
import { tools } from "@/lib/tools";

export const metadata = pageMeta("/about", "About: why we hate PDFs", "Why yHatePDF exists and why it doesn't want your files.");
export default function AboutPage() {
  return <main id="main" className="about">
    <div className="tool-head"><div><h1>We don&apos;t even hate PDFs that much</h1><p>We hate what happens when you need to do one small thing to one.</p></div></div>
    <article className="story sheet torn">
      <div className="story-text"><h2>How it started</h2><p>You have two files. They need to be one file. One website wants an upload. The next one wants an account. Then there&apos;s a daily limit, and a watermark, and a free trial that needs a card.</p><p>For two files, bro.</p><p>Everything needed to join them was already in the browser. So we put it there. Then we split one, squashed one, signed one, and now there are {tools.length} tools and we may have a problem.</p>
        <h2>How it works</h2><p>Your browser opens the file, changes it and saves it. There is no server waiting for it, so there is nothing to upload, nothing to delete after an hour and nothing to leak.</p><p>If a tool can&apos;t keep something, it says so before you rely on it. If your file can&apos;t get smaller, you get told that too, not a 1% trophy.</p>
        <h2>What it costs</h2><p>Nothing. No plan, no limit, no watermark.</p></div>
      <div className="story-smug"><Smug mood="sorry" size={200} /><p>&quot;I&apos;m literally just a document.&quot;</p></div>
    </article>
    {support && <section className="team"><h2>Talk to us</h2><p>A tool broke, or a file came out wrong? Write to <a href={supportLink}>{support}</a> with the tool&apos;s name and what happened. Don&apos;t attach private documents.</p></section>}
    <p className="after"><Link className="button button-main" href="/tools" prefetch={false}>Go hurt a PDF</Link></p>
  </main>;
}
