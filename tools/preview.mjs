// Local preview of the GitHub Pages site. Approximates the Jekyll build:
// index.html -> home page (its Liquid is rendered), *.md -> *.html, .md links
// rewritten, front matter title or first H1 = title, _data/*.json -> site.data,
// every page wrapped in _layouts/default.html (rendered with Liquid).
// Pages are rebuilt on every request, so just edit and refresh.
//
//   node tools/preview.mjs        then open http://localhost:4000/ai-playbook/

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";
import { gfmHeadingId } from "marked-gfm-heading-id";
import { Liquid } from "liquidjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "/ai-playbook";
const PORT = Number(process.env.PORT) || 4000;

const liquid = new Liquid({ root: ROOT, timezoneOffset: 0 }); // Jekyll formats dates in the site time zone (UTC)
liquid.registerFilter("relative_url", (p) => BASE + (p.startsWith("/") ? p : "/" + p));
liquid.registerFilter("absolute_url", (p) => `http://localhost:${PORT}` + BASE + (p.startsWith("/") ? p : "/" + p));

liquid.registerFilter("jsonify", (v) => JSON.stringify(v));

// Minimal front matter: `key: [a, b]` lists, `key: "json string"` and plain `key: value`.
function splitFrontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: src };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    const list = kv[2].match(/^\[(.*)\]$/);
    data[kv[1]] = list ? list[1].split(",").map((x) => x.trim()).filter(Boolean)
      : kv[2].startsWith('"') ? JSON.parse(kv[2]) : kv[2].replace(/^'|'$/g, "");
  }
  return { data, body: src.slice(m[0].length) };
}

// Stand-in for Jekyll's site.pages: every .md outside the tooling folders.
function listPages(dir = ROOT, rel = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name.startsWith("_") || ["node_modules", "tools", "assets"].includes(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listPages(full, rel + e.name + "/"));
    else if (e.name.endsWith(".md") && e.name !== "README.md") {
      const { data, body } = splitFrontMatter(fs.readFileSync(full, "utf8"));
      out.push({ ...data, url: "/" + rel + e.name.replace(/\.md$/, ".html"), title: data.title || (body.match(/^#\s+(.+)$/m) || [])[1] });
    }
  }
  return out;
}

function readConfig() {
  const site = {};
  for (const line of fs.readFileSync(path.join(ROOT, "_config.yml"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (m) site[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  site.github = { repository_nwo: "cshipleygit/ai-playbook" };
  site.pages = listPages();
  site.data = {};
  const dataDir = path.join(ROOT, "_data");
  if (fs.existsSync(dataDir)) for (const f of fs.readdirSync(dataDir)) if (f.endsWith(".json")) site.data[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dataDir, f), "utf8"));
  return site;
}

function renderMarkdown(src) {
  const marked = new Marked(gfmHeadingId());
  marked.use({
    walkTokens(t) {
      if (t.type === "link" && !/^[a-z]+:/i.test(t.href)) t.href = t.href.replace(/\.md(#|$)/, ".html$1");
    },
  });
  return marked.parse(src);
}

async function renderPage(file, url) {
  const { data, body: src } = splitFrontMatter(fs.readFileSync(file, "utf8"));
  const title = data.title || (src.match(/^#\s+(.+)$/m) || [])[1];
  const dir = url.endsWith("/") ? url : url.slice(0, url.lastIndexOf("/") + 1);
  const site = readConfig();
  const page = { ...data, url, dir, title };
  const content = file.endsWith(".html") ? await liquid.parseAndRender(src, { site, page }) : renderMarkdown(src);
  const layout = fs.readFileSync(path.join(ROOT, "_layouts", "default.html"), "utf8");
  return liquid.parseAndRender(layout, { site, page, content });
}

const TYPES = { ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".ico": "image/x-icon" };

http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (!p.startsWith(BASE)) { res.writeHead(302, { Location: BASE + "/" }); return res.end(); }
    p = p.slice(BASE.length) || "/";

    let md = null, url = p;
    if (p === "/" || p === "/index.html") { md = fs.existsSync(path.join(ROOT, "index.html")) ? "index.html" : "README.md"; url = "/"; }
    else if (p.endsWith(".html")) md = p.slice(1, -5) + ".md";
    else if (p.endsWith("/")) md = p.slice(1) + "README.md";

    if (md) {
      const file = path.join(ROOT, md);
      if (file.startsWith(ROOT) && fs.existsSync(file)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
        return res.end(await renderPage(file, url));
      }
    } else {
      const file = path.join(ROOT, p);
      if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
        return res.end(fs.readFileSync(file));
      }
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found: " + p);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(String(e.stack || e));
  }
}).listen(PORT, () => console.log(`Preview: http://localhost:${PORT}${BASE}/`));
