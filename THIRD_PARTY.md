# Other people's work

## Files in this repository

| What | Where | Origin | Licence |
| --- | --- | --- | --- |
| Archivo, subsets | `app/fonts/archivo.woff2`, `og-600.ttf`, `og-900.ttf` | [Omnibus-Type/Archivo](https://github.com/Omnibus-Type/Archivo), Copyright 2020 The Archivo Project Authors | SIL OFL 1.1, text in `app/fonts/OFL-archivo.txt` |
| Reenie Beanie, subset | `app/fonts/reenie.woff2` | [Google Fonts](https://fonts.google.com/specimen/Reenie+Beanie), Copyright (c) 2010 James Grieshaber | SIL OFL 1.1, text in `app/fonts/OFL-reenie-beanie.txt` |
| GlyphLessFont, an invisible font for the text layer of a scan | inside `lib/pdf-client.ts` | [Tesseract](https://github.com/tesseract-ocr/tesseract) | Apache-2.0, same text as [LICENSE](LICENSE) |

The face, the icons, the paper and the sample PDF were made for this project.

## Installed by npm, not in this repository

`scripts/copy-engines.mjs` copies some of these into `public/`, so that your site serves them itself. If you put your build online, you hand them out, and their terms apply to your copy.

| Package | What it does here | Licence |
| --- | --- | --- |
| [pdfjs-dist](https://github.com/mozilla/pdf.js) | Reads and draws PDFs | Apache-2.0 |
| [pdf-lib](https://github.com/Hopding/pdf-lib) | Builds and edits PDFs | MIT |
| [pdfstudio](https://www.npmjs.com/package/pdfstudio) | [qpdf](https://github.com/qpdf/qpdf) compiled to WebAssembly, for passwords and repair | Apache-2.0. The build also holds zlib (zlib licence) and libjpeg (IJG licence: this software is based in part on the work of the Independent JPEG Group) |
| [tesseract.js](https://github.com/naptha/tesseract.js), tesseract.js-core | Reads scans | Apache-2.0. The core also holds Leptonica (BSD-2-Clause) and the picture libraries Leptonica needs, listed in [its repository](https://github.com/naptha/tesseract.js-core) |
| @tesseract.js-data/eng, /hin | What English and Hindi look like | The packages say MIT. The data comes from Tesseract's tessdata, which is Apache-2.0 |
| [docx](https://github.com/dolanmiu/docx), [ExcelJS](https://github.com/exceljs/exceljs), [PptxGenJS](https://github.com/gitbrent/PptxGenJS) | Write and read Office files | MIT |
| [mammoth](https://github.com/mwilliamson/mammoth.js) | Reads Word files | BSD-2-Clause |
| [JSZip](https://github.com/Stuk/jszip) | Zip files | MIT or GPL-3.0. This project uses it under MIT |
| Next.js, React | The site | MIT |

pdfjs-dist brings files by others, copied to `public/pdfjs` with their licence files next to them: the Adobe character maps (BSD-3-Clause, `cmaps/LICENSE`), the Foxit fonts (BSD-3-Clause, `standard_fonts/LICENSE_FOXIT`), the Liberation fonts (SIL OFL 1.1, `standard_fonts/LICENSE_LIBERATION`), colour profiles (CC0, `iccs/LICENSE`) and the picture decoders (`wasm/LICENSE_*`).

## Used only by the tests

qpdf (Apache-2.0), Ghostscript (AGPL-3.0) and Google Chrome have to be on the machine that runs `npm test`. They check the results from the outside. No part of them is in this repository or in the built site.
