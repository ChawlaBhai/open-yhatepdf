<p align="center"><img src="docs/media/logo.png" width="300" alt="yHatePDF. The logo reads: why hate PDF? The word hate is scratched out."></p>

<p align="center"><b>52 PDF tools that run inside your browser. Your files never leave it.</b></p>

<p align="center">
<a href="https://github.com/ChawlaBhai/open-yhatepdf/actions/workflows/ci.yml"><img src="https://github.com/ChawlaBhai/open-yhatepdf/actions/workflows/ci.yml/badge.svg" alt="Build and test"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-Apache--2.0-17191b" alt="Licence: Apache 2.0"></a>
<img src="https://img.shields.io/badge/runs%20in-the%20browser-14664f" alt="Runs in the browser">
</p>

![The front page. A sheet of paper with a smug face lies on a red cutting mat. A page is torn out of it, it is stamped NOT AGAIN and crushed into a ball. Then it locks itself with a yellow padlock, and the password is on a sticky note next to it.](docs/media/hero.webp)

<p align="center"><sub>The front page. Every hit runs the real tool on a real file: Tear splits it, Stamp prints on it, Crush took this one from 687 KB to 40 KB.</sub></p>

You want to join two files. Most websites for that want an upload, then an account, then a payment. Everything needed for the job is already in the browser, so this project does it there. It is a plain website without a backend: you can run it on your own computer, or put it online for your team.

## Nothing is uploaded, and you can check

![Chrome's developer tools next to the Merge PDF page. Three files were merged. The list shows only the page's own scripts and pictures, and the page says: uploaded so far, 0 bytes.](docs/media/network.webp)

<p align="center"><sub>Chrome's own Network panel after merging three files. The lines are the page fetching its parts. The ones that start with data: are the small page pictures, made on your device.</sub></p>

You don't have to believe that no file leaves. Your browser can show you.
Start your own copy first ([Run it](#run-it)); the live site also counts visits with Google Analytics, and this edition has no analytics.

1. Open a tool, for example Merge PDF, and press F12 (on a Mac, Cmd+Option+I).
2. Open the **Network** panel and clear it.
3. Add your files and run the tool.

Every line you see is the page fetching one of its own parts with a GET request. Click through them: no line carries your file, its name or its text. To see it in one go, type `-method:GET` into the filter box: the list is empty. Then open the tool again, load a file, turn off your internet and finish the job.

The tests check the same thing. `npm test` runs all 52 tools in Chrome, writes down every request, and fails if one goes to another site or is anything but a plain GET. The site also sends a Content-Security-Policy that lets its pages talk to their own address only.

## Merge, with the pages in front of you

![Three PDFs are added to Merge PDF. The page with the map is dragged from last to second place, then Merge is pressed and the new file is saved.](docs/media/merge.webp)

<p align="center"><sub>Three files in, one page dragged to where it belongs, one file out.</sub></p>

Split, organize, rotate, crop and the other page tools work on the same board. **PDF Studio** goes further: mix pages from several files, add text, pictures, signatures and black bars, then export once.

## Redact, so that it is gone

![An invented application for a flat is open in Redact PDF. A black bar is dragged over the phone and account number, then burned in. The page says the words under the bars are gone from the file.](docs/media/redact.webp)

<p align="center"><sub>The page is saved as a picture with the bar burned in. The words under it are not in the file any more. The person is invented.</sub></p>

A black box on top of a word hides nothing: the word can still be copied. Here the page is drawn again without it. The tests open the finished file and look for the hidden words in every part of it.

## All 52

![The 52 tools with their icons, from Merge PDF and Split PDF to Repair PDF and PDF Studio](docs/media/tools.webp)

| | |
| --- | --- |
| **Pages** | Merge, split, organize, rotate, crop, resize, reverse, duplicate, delete, extract |
| **From PDF** | JPG, PNG, WebP, text, Markdown, HTML, Word, Excel, PowerPoint |
| **To PDF** | Word, Excel, PowerPoint, HTML, Markdown, CSV, pictures, camera scans, typed text |
| **Mark up** | Edit, sign, annotate, watermark, page numbers, headers and footers, flatten, grayscale, invert |
| **Lock and hide** | Password (AES-256), unlock with your password, redact, metadata |
| **Fix** | Compress, OCR, compare, repair, extract images, remove blank pages |

There is also a small Chrome extension that opens a tool from the toolbar.

## Try it live

The live version is at [yhatepdf.site](https://www.yhatepdf.site).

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

## How it is built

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
| `scripts/make-media.mjs` | Films the pictures on this page |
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
