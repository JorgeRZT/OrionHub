// Builds public/whitepaper.pdf from ../ORION_Whitepaper_v0.1.md using Chrome's print-to-PDF.
// Usage: npm run whitepaper   (set CHROME_PATH if Chrome is not in a standard location)
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, statSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Marked } from "marked";

const root = resolve(import.meta.dirname, "..");
const source = resolve(root, "../ORION_Whitepaper_v0.1.md");
const output = resolve(root, "public/whitepaper.pdf");

export function slug(text) {
  return text.toLowerCase().replace(/<[^>]+>/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Markdown to an HTML fragment, with ids on headings and a linked table of contents. */
export function renderBody(markdown) {
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(text, depth) {
        return `<h${depth} id="${slug(text)}">${text}</h${depth}>\n`;
      },
    },
  });
  let html = marked.parse(markdown);

  // Link the items of the "Contents" list to the numbered section headings, in order.
  const sections = [...html.matchAll(/<h2 id="([^"]+)">(\d+)\. ([^<]+)<\/h2>/g)];
  html = html.replace(/(<h2 id="contents">Contents<\/h2>\s*<ol>)([\s\S]*?)(<\/ol>)/, (_m, open, items, close) => {
    let i = 0;
    const linked = items.replace(/<li>([\s\S]*?)<\/li>/g, (_x, inner) => {
      const sec = sections[i++];
      return sec ? `<li><a href="#${sec[1]}">${inner}</a></li>` : `<li>${inner}</li>`;
    });
    return open + linked + close;
  });
  return html;
}

const CSS = `
@page { size: A4; margin: 22mm 20mm 24mm 20mm;
  @bottom-left { content: "ORION Whitepaper v0.1 · Draft"; font: 8pt system-ui, sans-serif; color: #8a90a6; }
  @bottom-right { content: counter(page); font: 8pt system-ui, sans-serif; color: #8a90a6; } }
@page :first { margin: 0; @bottom-left { content: ""; } @bottom-right { content: ""; } }
* { box-sizing: border-box; }
html { font: 10.5pt/1.55 "Charter", "Georgia", "Times New Roman", serif; color: #1b1f2e; }
body { margin: 0; }
h1, h2, h3, h4, table, blockquote, .meta { font-family: ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", sans-serif; }
.cover { margin: 0 0 10mm; padding: 28mm 20mm 14mm; color: #fff; background: radial-gradient(ellipse at 80% 0%, #4b3fa8 0, #151a3a 55%, #070914 100%); position: relative; }
.front { padding: 0 20mm; }
.cover h1 { font-size: 40pt; margin: 0 0 4mm; letter-spacing: -.02em; }
.cover p.tag { font: 13pt/1.4 ui-rounded, system-ui, sans-serif; color: #b9c3ff; margin: 0; }
.cover .dots { position: absolute; right: 22mm; top: 22mm; width: 38mm; height: 26mm; }
.cover .dots i { position: absolute; width: 4.2mm; height: 4.2mm; border-radius: 50%; background: #fff; box-shadow: 0 0 5mm 1mm rgba(158,197,255,.7); }
.cover .dots i:nth-child(1) { left: 0; bottom: 2mm; } .cover .dots i:nth-child(2) { left: 15mm; top: 10mm; } .cover .dots i:nth-child(3) { right: 0; top: 2mm; }
h2 { font-size: 17pt; margin: 10mm 0 3mm; padding-bottom: 1.5mm; border-bottom: 1.5px solid #d9dcec; color: #141a3d; break-after: avoid; }
h3 { font-size: 12.5pt; margin: 6mm 0 2mm; color: #2a2f5c; break-after: avoid; }
h2#contents { break-before: page; margin-top: 0; }
p { margin: 0 0 3mm; orphans: 3; widows: 3; } ul, ol { margin: 0 0 3mm; padding-left: 6mm; } li { margin-bottom: 1mm; }
a { color: #3b33a6; text-decoration: none; }
table { width: 100%; border-collapse: collapse; margin: 3mm 0 5mm; font-size: 8.8pt; }
tr { break-inside: avoid; } thead { display: table-header-group; }
th, td { text-align: left; padding: 1.8mm 2.4mm; border: 1px solid #dcdfee; vertical-align: top; }
th { background: #eef0fb; color: #1d2350; font-weight: 700; }
tr:nth-child(even) td { background: #fafbff; }
blockquote { margin: 4mm 0 6mm; padding: 3.5mm 5mm; border-left: 3px solid #e0a82e; background: #fff8e8; font-size: 9.2pt; color: #4b3b10; }
blockquote p { margin: 0; }
hr { border: 0; border-top: 1px solid #d9dcec; margin: 8mm 0 4mm; }
em { color: #555b78; } strong { color: #141a3d; }
code { font: 9pt ui-monospace, Menlo, monospace; background: #f1f2f8; padding: 0 1mm; border-radius: 1mm; }
`;

export function buildHtml(markdown) {
  let body = renderBody(markdown);
  // Cover: the h1, the tagline paragraph and the metadata table become a header band.
  body = body.replace(/<h1 id="[^"]*">([\s\S]*?)<\/h1>\s*<p><strong>([\s\S]*?)<\/strong><\/p>/, (_m, title, tagline) =>
    `<div class="cover"><div class="dots" aria-hidden="true"><i></i><i></i><i></i></div><h1>${title}</h1><p class="tag">${tagline}</p></div>`);
  // The metadata table has an empty header row: drop it. Wrap the rest of the first page so it keeps its margins.
  body = body.replace(/<thead>\s*<tr>\s*<th>\s*<\/th>\s*<th>\s*<\/th>\s*<\/tr>\s*<\/thead>/, "");
  body = body.replace(/(<\/div>)(\s*<table>[\s\S]*?)(<h2 id="contents">)/, '$1<div class="front">$2</div>$3');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ORION Whitepaper v0.1</title><style>${CSS}</style></head><body>${body}</body></html>`;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const chrome = findChrome();
  if (!chrome) throw new Error("Chrome not found. Set CHROME_PATH.");
  const dir = mkdtempSync(join(tmpdir(), "orion-wp-"));
  const htmlPath = join(dir, "whitepaper.html");
  writeFileSync(htmlPath, buildHtml(readFileSync(source, "utf8")));
  const r = spawnSync(chrome, [
    "--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${output}`, `file://${htmlPath}`,
  ], { encoding: "utf8" });
  rmSync(dir, { recursive: true, force: true });
  if (!existsSync(output)) throw new Error(`PDF not created:\n${r.stderr}`);
  console.log(`Wrote ${output} (${Math.round(statSync(output).size / 1024)} KB)`);
}
