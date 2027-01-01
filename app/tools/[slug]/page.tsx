import dynamic from "next/dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Glyph from "@/components/Glyph";
import Meter from "@/components/Meter";
import { KeepTool } from "@/components/Offline";
import { absoluteUrl, siteName } from "@/lib/site";
import { toolCopy } from "@/lib/tool-copy";
import { categories, toolById, tools } from "@/lib/tools";

// Each kind of workspace is its own download, so a merge never pays for the Studio.
const PdfWorkspace = dynamic(() => import("@/components/PdfWorkspace"));
const PdfStudio = dynamic(() => import("@/components/PdfStudio"));
const SignatureStudio = dynamic(() => import("@/components/SignatureStudio"));
const ScanStudio = dynamic(() => import("@/components/ScanStudio"));
const SecurityWorkspace = dynamic(() => import("@/components/SecurityWorkspace"));

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return tools.map(tool => ({ slug: tool.id })); }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params, tool = toolById(slug); if (!tool) return { title: "No such tool" }; const title = `${toolCopy[slug].title} | ${siteName}`, description = `${tool.description} Free, no account, no watermark. Your file stays in your browser.`, images = [{ url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: "yHatePDF: 52 PDF tools that run in your browser" }];
  return { title: { absolute: title }, description, alternates: { canonical: tool.route }, openGraph: { type: "website", siteName, title, description, url: absoluteUrl(tool.route), images }, twitter: { card: "summary_large_image", title, description, images: images.map(i => i.url) } };
}

function Workspace({ slug }: { slug: string }) {
  if (slug === "studio" || slug === "edit-pdf" || slug === "redact") return <PdfStudio toolId={slug} />;
  if (slug === "sign") return <SignatureStudio />; if (slug === "scan-to-pdf") return <ScanStudio />;
  if (slug === "protect" || slug === "unlock") return <SecurityWorkspace mode={slug} />; return <PdfWorkspace toolId={slug} />;
}
export default async function ToolPage({ params }: Props) {
  const { slug } = await params, tool = toolById(slug); if (!tool) notFound(); const copy = toolCopy[slug], url = absoluteUrl(tool.route);
  const data = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebApplication", "@id": `${url}#tool`, name: tool.name, url, description: tool.description, applicationCategory: "UtilitiesApplication", operatingSystem: "Any, in a web browser", browserRequirements: "Needs JavaScript", isAccessibleForFree: true, featureList: copy.know, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, isPartOf: { "@type": "WebSite", name: siteName, url: absoluteUrl("/") } },
    { "@type": "BreadcrumbList", itemListElement: [[siteName, absoluteUrl("/")], ["All tools", absoluteUrl("/tools")], [tool.name, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    { "@type": "FAQPage", mainEntity: copy.ask.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ] };
  return <main id="main" className="tool">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <div className="tool-head"><div><h1>{tool.name}</h1><p>{tool.description}</p></div><Meter /></div>
    <Workspace slug={slug} /><KeepTool tool={slug} />
    <noscript><p className="feedback error">The tools are JavaScript, running in your browser instead of on a server. Turn it on and they work.</p></noscript>
    <div className="manual sheet torn"><section><h2>How it goes</h2><ol>{copy.steps.map(step => <li key={step}>{step}</li>)}</ol></section><section><h2>Good to know</h2><ul>{copy.know.map(line => <li key={line}>{line}</li>)}</ul></section><section className="asked"><h2>People ask</h2>{copy.ask.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}<div><h3>Is my file uploaded?</h3><p>No. It is opened, changed and saved inside your browser. No account, no watermark, no daily limit.</p></div></section></div>
    <nav className="next-tools" aria-label="Related tools"><h2>While you&apos;re angry</h2><ul>{copy.next.map(id => toolById(id)!).map(next => <li key={next.id}><Link href={next.route} prefetch={false}><Glyph id={next.id} /><span><b>{next.name}</b><small>{next.description}</small></span></Link></li>)}</ul><p><Link href="/tools" prefetch={false}>All {tools.length} tools</Link> or more in <Link href={`/tools#${tool.category}`} prefetch={false}>{categories[tool.category].label}</Link></p></nav>
  </main>;
}
