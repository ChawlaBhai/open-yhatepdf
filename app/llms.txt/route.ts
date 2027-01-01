import { siteDescription, siteUrl } from "@/lib/site";
import { toolCopy } from "@/lib/tool-copy";
import { categories, categoryOrder, tools } from "@/lib/tools";

export const dynamic = "force-static";
export function GET() {
  const list = categoryOrder.map(category => `### ${categories[category].label}\n${tools.filter(tool => tool.category === category).map(tool => `- [${tool.name}](${siteUrl}${tool.route}): ${tool.description} Takes: ${tool.takes ? tool.takes.replace(/[a-z]+\/[a-z.*]+,?/g, "").replace(/,$/, "") || "pictures" : "typed text"}. Gives: ${tool.output}. ${toolCopy[tool.id].know[0]}`).join("\n")}`).join("\n\n");
  const body = `# yHatePDF

> ${siteDescription}

Files are opened, changed and saved in the visitor's own browser with pdf-lib, PDF.js, qpdf (WebAssembly) and Tesseract.js. There is no document server. The site's Content-Security-Policy lets pages contact only the site itself. Tools that were opened once work without a connection. There is no account, no payment, no watermark and no file limit set by the site.

## Pages
- [Home](${siteUrl}/)
- [All tools](${siteUrl}/tools)
- [PDF Studio](${siteUrl}/tools/studio)
- [Privacy](${siteUrl}/privacy)
- [About](${siteUrl}/about)
- [Chrome extension](${siteUrl}/extension)

## What it can't do
- Office conversions carry words and tables, not the original design. PDF to PowerPoint gives slides as pictures.
- OCR reads English and Hindi only.
- Signatures are visible marks, not certificate based digital signatures.
- Redacted, grayscale and inverted pages become pictures.
- Existing words in a PDF can't be retyped.
- Unlock needs the password. It does not break encryption.

## Tools
${list}
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
