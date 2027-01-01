# How yHatePDF is put together

The idea behind the look is in [STORY.md](STORY.md).

## Pages

`lib/tools.ts` lists the 52 tools: name, address, category, what goes in and out. The tool pages, search, `/tools`, the sitemap and `llms.txt` all read it. `lib/tool-copy.ts` holds the words under each tool (steps, limits, questions, related tools) and the page title; it is only used on the server, so it adds nothing to the script a visitor downloads.

Every tool has its own page at `/tools/<id>`. `app/tools/[slug]/page.tsx` picks one of five workspaces, and each is a separate download:

| Workspace | Tools |
|---|---|
| `PdfWorkspace` | Everything with a page board, pictures or typed text |
| `PdfStudio` | PDF Studio, Edit PDF, Redact PDF |
| `SignatureStudio` | Sign PDF |
| `ScanStudio` | Scan to PDF |
| `SecurityWorkspace` | Protect, Unlock |

The front page is `components/home`: `Rage.tsx` (what happens), `paper.ts` (the paper, WebGL without a library) and `face.ts`.

## The engine

`lib/pdf-client.ts` does the PDF work with pdf-lib, PDF.js, JSZip, Canvas and qpdf. Functions return a finished `{ blob, name, said }`; saving is the page's job. `lib/engine.ts` loads all of it, and only when a file is likely: hover, focus, a file dragged over. `prepare(tool)` then fetches what the tool will need later, so a job can be finished offline. Search engines and people who only read never download it.

- `lib/pdf-ink.ts` draws in the page as it is read. PDFs are often stored sideways or with an odd crop box; `onPageAsRead` takes care of that for numbers, watermarks, notes, signatures and Studio marks. `Ink` writes text, and draws letters the built-in PDF fonts lack (Hindi, the rupee sign) as small pictures.
- `lib/pdf-flow.ts` sets headings, lists, tables and code as pages. Markdown, HTML, Word, Excel, CSV and Create PDF share it.
- `lib/pdf-compress.ts` shrinks the pictures inside a PDF one by one and leaves text, links and forms alone.
- `lib/office-client.ts` reads and writes Office files.

One untouched file is edited in place, so bookmarks, links and form fields survive. A rearranged or merged file is built fresh from its pages and loses bookmarks and fillable fields.

Files that are encrypted but open without a password are decrypted first if their owner allows changes. If the owner doesn't, the tool says so and points to Unlock PDF. Nothing guesses passwords.

Redaction draws the page as a picture, burns the bars in, and builds a new file that never contains the original page.

## The promise, and how it is kept

- `lib/uploads.ts` is the first script on every page. It wraps fetch, XHR, beacons, sockets and forms and adds up the bytes sent. Nothing else on the site may claim a number.
- `next.config.ts` sends a Content-Security-Policy that starts from `default-src 'self'`. Each exception is listed there with its reason: WebAssembly for qpdf and the readers, `data:` and `blob:` for previews drawn in the page, and inline scripts, because Next writes each prebuilt page's data into it. No inline styles and no `unsafe-eval`. `scripts/test-tools.mjs` fails a tool if the browser refuses anything under this policy.
- `public/sw.js` is the service worker, written by hand. It keeps same-site GET responses in a cache named after the build, so a tool that was opened once works with the network off. Pages are fetched from the network first; a new build deletes the old cache. It never answers or stores anything from another site. `components/Offline.tsx` starts it, and on a tool's page fetches that tool's engine in a quiet moment.
- `lib/use-leave-guard.ts` asks before a page with unsaved work is left: reload, links, search, back. Every workspace passes it one boolean.
- The browser's storage holds three things at most: the theme, the signature if "Keep my signature on this device" was ticked in Sign, and the service worker's cache. The privacy page lists them. The scan reader is told not to keep its own copy in IndexedDB.
- OCR, its language data (English, and Hindi when chosen), the PDF.js worker, its fonts and qpdf are all served from this site. `scripts/copy-engines.mjs` copies them out of `node_modules` after every install.
- Saved files are clicked on a link that is never put in the page, so no script that listens to the page can read their names.

## Checking it

```bash
npm run build && npm test
npm test -- merge split   # only these tools
```

This runs all 52 tools in Chrome with sample files, opens every result and checks it: page order, words, positions on sideways pages, words gone after redaction, AES-256, and that every request was a plain GET to the site itself. It needs `qpdf`, `gs` and Chrome. On a Mac it also opens mended files with Apple's engine. `node scripts/test-search.mjs` checks that "jpg to pdf" and "pdf to jpg" find different tools. Also run `npm run typecheck` and `npm run lint`.

`node scripts/make-sample.mjs` makes the sample on the front page. `npm run extension` (part of the build) packs the extension into `public/downloads`, with the address of your site in it. After changing the extension, raise its version in `extension/manifest.json`.
