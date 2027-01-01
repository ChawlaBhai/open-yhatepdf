# Contributing

Bug reports and small, focused pull requests are welcome. For a bigger change, open an issue first so we can agree on the idea before you spend time on it.

1. Set the project up as described in [README.md](README.md).
2. Make your change. Keep one topic per pull request.
3. Run `npm run typecheck`, `npm run lint`, and `npm run build && npm test`. To run only some tools: `npm test -- merge split`.
4. A new tool needs an entry in `lib/tools.ts`, its words in `lib/tool-copy.ts`, and a case in `scripts/test-tools.mjs` that opens the result and checks it.

Three rules the project keeps:

- No file leaves the browser. No analytics, no scripts or fonts from other sites. The tests fail if a page makes any request that is not a plain GET to its own site.
- If a tool can't keep something, the page says so before you use it.
- Don't add fonts, icons or pictures unless their licence allows it. List them in [THIRD_PARTY.md](THIRD_PARTY.md).

By contributing you agree that your work is licensed under Apache-2.0.
