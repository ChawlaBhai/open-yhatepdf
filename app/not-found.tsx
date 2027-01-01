import type { Metadata } from "next";
import Link from "next/link";
import Smug from "@/components/Smug";
// A page that isn't there has no address of its own to point at and nothing to index. Next adds the noindex by itself; the site-wide "index, follow" and the link to the front page are taken off here.
export const metadata: Metadata = { title: "Nothing here", robots: null, alternates: { canonical: null } };
export default function NotFound() { return <main id="main" className="lost"><Smug size={150} /><h1>This page is intentionally left blank</h1><p>Error 404. It likes that very much.</p><p className="row-links"><Link className="button button-main" href="/">Get back at it</Link><Link className="button" href="/tools">All the tools</Link></p></main>; }
