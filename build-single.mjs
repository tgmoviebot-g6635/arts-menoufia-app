// Builds one self-contained HTML per page (CSS + all JS inlined).
import { build } from "/home/sandbox/tools/node_modules/esbuild/lib/main.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const pages = [
  { html: "next/index.html", entry: "next/assets/js/app.js", out: "dist/ArtsMenoufia.html", title: "آداب المنوفية" },
  { html: "next/manager.html", entry: "next/assets/js/manager.js", out: "dist/ArtsMenoufia-Manager.html", title: "لوحة مسؤول القسم" },
  { html: "next/owner.html", entry: "next/assets/js/owner.js", out: "dist/ArtsMenoufia-Owner.html", title: "لوحة المالك" },
];
mkdirSync("dist", { recursive: true });

for (const p of pages) {
  const res = await build({
    entryPoints: [p.entry], bundle: true, format: "esm", minify: true, write: false,
    external: ["https://*"], target: ["es2020"], legalComments: "none",
  });
  const js = res.outputFiles[0].text;
  const css = readFileSync("next/assets/css/app.css", "utf8");
  let html = readFileSync(p.html, "utf8");
  html = html.replace(/<link rel="stylesheet" href="assets\/css\/app\.css[^"]*">/, `<style>\n${css}\n</style>`);
  html = html.replace(/<script type="module" src="assets\/js\/[a-z]+\.js[^"]*"><\/script>/, `<script type="module">\n${js}\n</script>`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${p.title}</title>`);
  writeFileSync(p.out, html);
  console.log(p.out, (html.length / 1024).toFixed(1) + " KB");
}
