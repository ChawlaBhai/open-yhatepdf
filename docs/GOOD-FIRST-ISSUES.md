# Good first issues

Small, real and described well enough to start. Say in the issue that you are on it.

## 1. More paper sizes in Resize pages

Resize knows A4, Letter and A5. Legal and A3 are missing.
Files: `resize` in `lib/pdf-client.ts`, `paper` in `lib/pdf-types.ts`, the choice in `components/PdfWorkspace.tsx`, the words in `lib/tools.ts` and `lib/tool-copy.ts`.
Done when: both sizes can be picked, and `scripts/test-tools.mjs` has a case that measures the new page.

## 2. Another language for Searchable PDF

It reads English and Hindi. Pick a language you can read yourself.
Files: `package.json` (its `@tesseract.js-data` package), `scripts/copy-engines.mjs`, `READS` in `lib/pdf-client.ts`, `THIRD_PARTY.md`.
Done when: a scanned page in that language becomes searchable, and a visitor who doesn't pick it doesn't download it.

## 3. Run the tests with another Chromium

`scripts/test-tools.mjs` always starts the installed Google Chrome. People with only Chromium can't run it.
Files: `scripts/test-tools.mjs`, `README.md`.
Done when: `CHROME=/path/to/chromium npm test` uses that browser, and nothing changes without it.

## 4. Let page numbers start from another number

Add page numbers always counts from the first page of the file. The page says "Not yet" to the question.
Files: the `page-numbers` part of `exportAdjusted` in `lib/pdf-client.ts`, `ExportOptions` in `lib/pdf-types.ts`, the form in `components/PdfWorkspace.tsx`, the answer in `lib/tool-copy.ts`.
Done when: a file can start at 5, and a test in `scripts/test-tools.mjs` reads the number from the finished page.
