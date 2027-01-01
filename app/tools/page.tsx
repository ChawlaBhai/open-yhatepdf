import ToolFilter from "@/components/ToolFilter";
import ToolList from "@/components/ToolList";
import { absoluteUrl, pageMeta } from "@/lib/site";
import { tools } from "@/lib/tools";

export const metadata = pageMeta("/tools", `All ${tools.length} PDF tools, free and in your browser`, "Merge, split, compress, convert, sign, lock, redact, repair and more. No account, no watermark, no upload.");
export default function AllTools() {
  const data = { "@context": "https://schema.org", "@type": "ItemList", name: "yHatePDF tools", numberOfItems: tools.length, itemListElement: tools.map((tool, i) => ({ "@type": "ListItem", position: i + 1, name: tool.name, url: absoluteUrl(tool.route) })) };
  return <main id="main" className="all-tools"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} /><div className="tool-head"><div><h1>{tools.length} ways to deal with a PDF</h1><p>All free. All in your browser. None of them want your email.</p></div></div><ToolFilter /><ToolList full /></main>;
}
