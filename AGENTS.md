# For agents, and for people in a hurry

yHatePDF is a website with 52 PDF tools. All the work happens in the visitor's browser. There is no backend, no database, no account and no key. Next.js, React and TypeScript.

## Commands

Node.js 22.13 or newer.

| To | Run |
| --- | --- |
| Install | `npm ci` |
| Work on it | `npm run dev`, then http://localhost:3000 |
| Check types | `npm run typecheck` |
| Check style | `npm run lint` |
| Build | `npm run build` (also builds the extension) |
| Run the build | `npm start` |
| Test the search box | `npm run test:search` |
| Test every tool | `npm run build && npm test` |
| Test some tools | `npm run build && npm test -- merge redact` |
| Build the extension | `npm run extension` |

`npm test` needs Google Chrome, qpdf and Ghostscript. It starts the built site on port 3123 itself, so build first and keep the port free. All tools take a few minutes. Before you hand in a change, run typecheck, lint, build and the tests of the tools you touched.

## Where things are

- `lib/tools.ts`: the list of tools. Pages, search and sitemap come from it. `lib/tool-copy.ts`: the words under each tool.
- `lib/pdf-client.ts`: the PDF work. `lib/office-client.ts`: Word, Excel, PowerPoint.
- `components/PdfWorkspace.tsx`: the screen most tools share. `components/PdfStudio.tsx`: Studio and Redact.
- `components/home/`: the front page.
- `scripts/test-tools.mjs`: one or more cases for every tool, with sample files from `scripts/test-fixtures.mjs`.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the parts work together.

## Rules

1. No file, file name or text from a file leaves the browser. No analytics. No script, font or picture from another site. The tests fail on any request that is not a plain GET to the site itself.
2. What is redacted must be gone from the file, not covered.
3. HTML from a file reaches the page only through `lib/safe-html.ts`.
4. If a tool loses something, the page says so before the person uses it.
5. A new tool needs an entry in `lib/tools.ts`, its words in `lib/tool-copy.ts` and a case in `scripts/test-tools.mjs`.
6. Anything by somebody else needs a licence that allows it and a line in `THIRD_PARTY.md`. No GPL or AGPL code in the site.
7. Plain words on the pages. No invented users, numbers or quotes.

## Leave alone

- `public/pdfjs`, `public/tesseract`, `public/wasm`, `public/pdf.worker.min.mjs`, `public/downloads`: made by scripts, not in git.
- `next-env.d.ts` and `.next/`: made by Next.js.
- `LICENSE`, `NOTICE` and the licence texts in `app/fonts`.
