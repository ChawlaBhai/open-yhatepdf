"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- when this page shows, the router is what broke: a plain link reloads everything */
import "./globals.css";

/** The page for when the site itself falls over. It has its own because the built-in one is styled inline, which this site's own rules forbid. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return <html lang="en"><body><main id="main" className="lost"><h1>Something broke. Not your file.</h1><p>The page fell over. Your file never left your device, so nothing of yours is lost anywhere else.</p><p className="row-links"><button className="button button-main" onClick={reset}>Try again</button><a className="button" href="/">Start over</a></p></main></body></html>;
}
