import { pageMeta } from "@/lib/site";
import Glyph from "@/components/Glyph";
import Smug from "@/components/Smug";
import { version } from "@/extension/manifest.json";

export const metadata = pageMeta("/extension", "Chrome extension: PDF tools one click away", "A small Chrome button that opens the right yHatePDF tool. Reads nothing, tracks nothing. Add it by hand in a minute.");
const opens: [string, string][] = [["merge", "Merge"], ["split", "Split"], ["compress", "Compress"], ["sign", "Sign"], ["organize", "Organize"], ["studio", "Studio"]];
const steps = ["Download the ZIP and unpack it. Put the folder somewhere it can stay.", "Open chrome://extensions in Chrome, Edge or Brave.", "Turn on Developer mode, top right.", "Press Load unpacked and pick the folder. Then pin the button."];
export default function ExtensionPage() {
  return <main id="main" className="ext">
    <div className="tool-head"><div><h1>Hate them from the toolbar</h1><p>One button. It opens the tool you need in a new tab, and that is all it does.</p></div></div>
    <div className="ext-body">
      <div className="popup sheet" aria-hidden="true"><div className="popup-top"><Smug size={44} /><b>What did it do now?</b></div><div className="popup-grid">{opens.map(([id, label]) => <span key={id}><Glyph id={id} size={40} />{label}</span>)}</div><p>All 52 tools</p></div>
      <div className="sheet ext-how"><h2>Put it in by hand</h2><p>It takes about a minute.</p><ol>{steps.map(s => <li key={s}>{s}</li>)}</ol><a className="button button-main" href="/downloads/yhatepdf-extension.zip" download>Download the extension</a><p className="hint">Version {version}. You can read every file in it.</p></div>
      <ul className="ext-facts"><li><b>It can&apos;t see your tabs.</b> It asks Chrome for one permission: adding two lines to the right click menu.</li><li><b>It never touches a file.</b> You pick the file on the site, in your browser, as always.</li><li><b>Alt+Shift+Y opens the Studio.</b> Change the keys in chrome://extensions/shortcuts.</li></ul>
    </div>
  </main>;
}
