// Bundles the landing page's find bar (components/LandingFind.tsx) for the static public/index.html:
// public/assets/find.js, and public/assets/find.css = the app's own styles (app/globals.css) scoped under .lf.
// Runs before `next dev` and `next build` (predev / prebuild); both outputs are gitignored.
import { build, transform } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";

await build({
  entryPoints: ["components/LandingFind.tsx"],
  outfile: "public/assets/find.js",
  bundle: true, minify: true, format: "esm", jsx: "automatic", target: "es2020",
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" }, // next/link reads process.env.__NEXT_*
  logLevel: "warning",
});

const app = readFileSync("app/globals.css", "utf8");
const keyframes = app.match(/^@keyframes [^\n]+$/gm) ?? []; // one line each; they can't nest
const body = app.replace(/^@keyframes [^\n]+$/gm, "").replace(/^:root \{/m, "& {");
const scoped = `.lf { font-size: 13px; line-height: 20px; color: var(--ink); text-align: left;\n${body}\n}\n${keyframes.join("\n")}\n`;
const { code } = await transform(scoped, { loader: "css", minify: true, target: "chrome100" });
writeFileSync("public/assets/find.css", code);
