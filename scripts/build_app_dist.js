// @ts-check
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function isExternalUrl(ref) {
  return /^(?:https?:|data:|blob:|\/\/)/i.test(ref.trim());
}

function resolveLocalAsset(baseDir, ref) {
  const cleanRef = decodeURIComponent(ref.split(/[?#]/)[0].trim());
  const absPath = path.resolve(baseDir, cleanRef);
  if (!fs.existsSync(absPath)) {
    throw new Error(`Saknad lokal resurs i SixthWorldNexus_App.html: ${ref} (sökte ${absPath})`);
  }
  return absPath;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".woff2") return "font/woff2";
  if (ext === ".woff") return "font/woff";
  if (ext === ".ttf") return "font/ttf";
  if (ext === ".svg") return "image/svg+xml";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "application/octet-stream";
}

function minifyCss(cssText) {
  return cssText
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s*\r?\n\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .trim();
}

function inlineCssAssets(cssText, cssAbsPath) {
  const cssDir = path.dirname(cssAbsPath);
  let inlinedAssets = 0;
  const rewritten = cssText.replace(
    /url\(\s*(["']?)([^)"']+)\1\s*\)/gi,
    (fullMatch, _quote, assetRef) => {
      const trimmed = assetRef.trim();
      if (!trimmed || isExternalUrl(trimmed) || trimmed.startsWith("#")) {
        return fullMatch;
      }
      const cleanRef = decodeURIComponent(trimmed.split(/[?#]/)[0]);
      const assetAbs = path.resolve(cssDir, cleanRef);
      if (!fs.existsSync(assetAbs)) {
        throw new Error(`Saknad CSS-resurs refererad i ${cssAbsPath}: ${assetRef} (sökte ${assetAbs})`);
      }
      const b64 = fs.readFileSync(assetAbs).toString("base64");
      const mime = getMimeType(assetAbs);
      inlinedAssets += 1;
      return `url(data:${mime};base64,${b64})`;
    }
  );
  return { css: minifyCss(rewritten), inlinedAssets };
}

function buildAppDist() {
  const startMs = Date.now();
  const srcHtmlPath = path.join(ROOT, "SixthWorldNexus_App.html");
  if (!fs.existsSync(srcHtmlPath)) {
    throw new Error(`Hittade inte ${srcHtmlPath}`);
  }

  let html = fs.readFileSync(srcHtmlPath, "utf8");
  let inlinedCssCount = 0;
  let inlinedAssetCount = 0;
  let inlinedJsCount = 0;

  // Bädda in lokala stylesheets (<link rel="stylesheet" href="...">) samt favicon (<link rel="icon" href="...">)
  html = html.replace(
    /<link\b([^>]*?)\bhref=["']([^"']+)["']([^>]*?)\/?>/gi,
    (fullMatch, before, href, after) => {
      const attrs = `${before} ${after}`;
      if (isExternalUrl(href)) {
        return fullMatch;
      }
      if (/\brel=["'][^"']*icon[^"']*["']/i.test(attrs)) {
        const absPath = resolveLocalAsset(ROOT, href);
        const b64 = fs.readFileSync(absPath).toString("base64");
        const mime = getMimeType(absPath);
        inlinedAssetCount += 1;
        return `<link${before}href="data:${mime};base64,${b64}"${after}>`;
      }
      if (!/\brel=["'][^"']*stylesheet[^"']*["']/i.test(attrs)) {
        return fullMatch;
      }
      const absPath = resolveLocalAsset(ROOT, href);
      const rawCss = fs.readFileSync(absPath, "utf8");
      const { css: resolvedCss, inlinedAssets } = inlineCssAssets(rawCss, absPath);
      const css = resolvedCss.replace(/<\/style/gi, "<\\/style");
      inlinedCssCount += 1;
      inlinedAssetCount += inlinedAssets;
      return `<style data-inlined-from="${href}">\n${css}\n</style>`;
    }
  );

  // Bädda in lokala bilder (<img src="...">) som base64 data-URI
  html = html.replace(
    /<img\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*?)>/gi,
    (fullMatch, before, src, after) => {
      if (isExternalUrl(src)) {
        return fullMatch;
      }
      const absPath = resolveLocalAsset(ROOT, src);
      const b64 = fs.readFileSync(absPath).toString("base64");
      const mime = getMimeType(absPath);
      inlinedAssetCount += 1;
      return `<img${before}src="data:${mime};base64,${b64}"${after}>`;
    }
  );

  // Bädda in lokala skript (<script src="..."></script>)
  html = html.replace(
    /<script\b([^>]*?)\bsrc=["']([^"']+)["']([^>]*?)>\s*<\/script>/gi,
    (fullMatch, before, src, after) => {
      if (isExternalUrl(src)) {
        return fullMatch;
      }
      const absPath = resolveLocalAsset(ROOT, src);
      const js = fs.readFileSync(absPath, "utf8").replace(/<\/script/gi, "<\\/script");
      inlinedJsCount += 1;
      return `<script data-inlined-from="${src}">\n${js}\n</script>`;
    }
  );

  const distDir = path.join(ROOT, "dist");
  fs.mkdirSync(distDir, { recursive: true });
  const outPath = path.join(distDir, "SixthWorldNexus.html");
  fs.writeFileSync(outPath, html, "utf8");

  const sizeMb = (Buffer.byteLength(html, "utf8") / (1024 * 1024)).toFixed(2);
  console.log(
    `[PASS] Byggde dist/SixthWorldNexus.html (${inlinedCssCount} CSS, ${inlinedAssetCount} base64-resurser, ${inlinedJsCount} JS inbäddade, ${sizeMb} MB, ${Date.now() - startMs} ms)`
  );
}

buildAppDist();