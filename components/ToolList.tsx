import Link from "next/link";
import Glyph from "@/components/Glyph";
import { categories, categoryOrder, tools } from "@/lib/tools";

/** All the tools, in drawers. `full` adds the one line descriptions. */
export default function ToolList({ full = false }: { full?: boolean }) {
  const Head = full ? "h2" : "h3";
  return <div className={`drawers ${full ? "is-full" : ""}`}>{categoryOrder.map(category => { const group = tools.filter(tool => tool.category === category); return <section key={category} id={full ? category : undefined} data-drawer><Head><span className="label">{categories[category].label}</span><small>{categories[category].line}</small></Head><ul>{group.map(tool => <li key={tool.id} data-tool-id={tool.id} data-tool-item={`${tool.name} ${tool.keywords} ${tool.description}`.toLowerCase()}><Link href={tool.route} prefetch={false}><Glyph id={tool.id} size={full ? 48 : 40} /><span><b>{tool.name}</b>{full && <small>{tool.description}</small>}</span></Link></li>)}</ul></section>; })}</div>;
}
