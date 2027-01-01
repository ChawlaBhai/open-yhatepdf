# yHatePDF

52 PDF tools that run inside your browser. Your files never leave it.

![The front page: a smug PDF on a red cutting mat, with buttons to tear, staple, crush, scribble on, redact and stamp it](docs/home.webp)

You want to join two files. Most websites for that want an upload, then an account, then a payment. Everything needed for the job is already in the browser, so this project does it there. It is a plain website without a backend: you can run it on your own computer, or put it online for your team.

The live version is [yhatepdf.site](https://www.yhatepdf.site).

## Check it yourself

You don't have to believe that no file leaves. Your browser can show you.
Start your own copy first ([Run it](#run-it)); the live site also counts visits with Google Analytics, and this edition has no analytics.

1. Open a tool, for example Merge PDF, and press F12 (on a Mac, Cmd+Option+I).
2. Open the **Network** panel and clear it.
3. Add your files and run the tool.

Every line you see is the page fetching one of its own parts with a GET request. Click through them: no line carries your file, its name or its text. Then open the tool again, load a file, turn off your internet and finish the job.

The tests check the same thing. `npm test` runs all 52 tools in Chrome, writes down every request, and fails if one goes to another site or is anything but a plain GET. The site also sends a Content-Security-Policy that lets its pages talk to their own address only.

## What it does

| | |
| --- | --- |
| **Pages** | Merge, split, organize, rotate, crop, resize, reverse, duplicate, delete, extract |
| **From PDF** | JPG, PNG, WebP, text, Markdown, HTML, Word, Excel, PowerPoint |
| **To PDF** | Word, Excel, PowerPoint, HTML, Markdown, CSV, pictures, camera scans, typed text |
| **Mark up** | Edit, sign, annotate, watermark, page numbers, headers and footers, flatten, grayscale, invert |
| **Lock and hide** | Password (AES-256), unlock with your password, redact, metadata |
| **Fix** | Compress, OCR, compare, repair, extract images, remove blank pages |

PDF Studio combines several of these: mix pages from several files, add text, pictures, signatures and black bars, then export once. There is also a small Chrome extension that opens a tool from the toolbar.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```bash
git clone https://github.com/ChawlaBhai/open-yhatepdf.git
cd open-yhatepdf
npm ci
npm run dev
```

Open http://localhost:3000.

For the built version, which also works offline once a tool was opened:

```bash
npm run build
npm start
```

To put it online, copy `.env.example` to `.env`, set `NEXT_PUBLIC_SITE_URL` to your address and build again. Any host that runs Next.js will do.

To run the tests you also need Google Chrome, [qpdf](https://qpdf.readthedocs.io) and [Ghostscript](https://ghostscript.com) (`brew install qpdf ghostscript`). They check the finished files from the outside.

```bash
npm run build
npm test
npm test -- merge redact   # only these tools
```

To try the extension, run `npm run extension`, unpack `public/downloads/yhatepdf-extension.zip`, and load the folder in `chrome://extensions` with Developer mode on.

## How the code is laid out

| Path | What is in it |
| --- | --- |
| `app/` | The pages. Every tool is at `/tools/<id>` |
| `components/` | The workspaces: page board, Studio, signature, scan, security |
| `components/home/` | The front page, where you take it out on a PDF |
| `lib/tools.ts` | The list of all 52 tools |
| `lib/tool-copy.ts` | The words under each tool |
| `lib/pdf-client.ts` | The PDF work |
| `lib/office-client.ts` | Word, Excel and PowerPoint |
| `lib/uploads.ts` | Counts every byte a page sends and shows it |
| `public/sw.js` | Keeps opened tools for use without a connection |
| `extension/` | The Chrome extension |
| `scripts/test-tools.mjs` | Runs each tool and opens the result to check it |

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) says how the parts work together. [docs/STORY.md](docs/STORY.md) says why it looks like this.

## Make it yours

1. **Fewer tools.** Take lines out of `lib/tools.ts`. The pages, the search and the sitemap follow.
2. **A new tool.** Add it to `lib/tools.ts` and `lib/tool-copy.ts`, write the work in `lib/pdf-client.ts`, and add a case to `scripts/test-tools.mjs`.
3. **Another OCR language.** Install its `@tesseract.js-data` package, add its code to `scripts/copy-engines.mjs` and its name to `READS` in `lib/pdf-client.ts`.
4. **The look.** Colours are at the top of `app/globals.css`. The face is drawn in `components/home/face.ts`.
5. **Name and address.** `lib/site.ts` and `.env`. The extension takes its address from the same setting.

There is no payment code. If you want to charge for something, that part is yours to build.

## What it does not do

- Word and Excel files come across as text and tables, without the original layout or charts. PDF to PowerPoint makes slides out of pictures.
- OCR reads English and Hindi.
- Signatures are drawings on the page. They are not certificate-based digital signatures.
- Redaction turns the whole page into a picture, so the words under the bar are gone and the rest of that page can't be selected either.
- Merged and rearranged files lose bookmarks and fillable fields.
- Very large files are limited by the memory of your device.

## Licence

[Apache-2.0](LICENSE). The name, the face and the icons are not part of it, see [NOTICE](NOTICE). Fonts and libraries by others are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
