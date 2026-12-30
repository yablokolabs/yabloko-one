// Keep the first render independent of secondary network requests.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const data = (name) => readFileSync("public/" + name);
const source = (name) => data(name).toString("utf8").replaceAll("\r\n", "\n");
const digest = (text) =>
  "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const code = execFileSync(
  "esbuild",
  ["public/app.js", "--bundle", "--target=es2022", "--format=iife", "--minify"],
  { encoding: "utf8" }
).trim();
const css = source("style.css").replace(
  /url\(\.\/(fonts\/[\w.-]+\.woff2)\)/g,
  (_, path) =>
    "url(data:font/woff2;base64," + data(path).toString("base64") + ")"
);
const logo =
  "data:image/svg+xml;base64," + data("brand.svg").toString("base64");
const html = source("index.html")
  .replaceAll("./brand.svg", logo)
  .replace(
    '<link rel="stylesheet" href="./style.css" />',
    () => "<style>" + css + "</style>"
  )
  .replace(
    '<script type="module" src="./app.js"></script>',
    () =>
      "<!--\n" +
      source("fonts/OFL.txt") +
      '\n--><script type="module">' +
      code +
      "</script>"
  );
if (!html.includes(code) || !html.includes(css))
  throw new Error("Missing bundle entry");
const headers = `/*
  Content-Security-Policy: default-src 'none'; script-src ${digest(
    code
  )}; style-src ${digest(
  css
)}; img-src data: blob:; font-src data:; connect-src https://yablokolabs-yabloko-fde.hf.space; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: DENY
  Cache-Control: no-cache, no-transform
`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", html);
writeFileSync("dist/_headers", headers);
