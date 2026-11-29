// IStore+ — static site checks (no dependencies). Run: npm test
// Brand, links/images, SEO basics, demo-only forms, CSP compatibility, secrets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SELF = fileURLToPath(import.meta.url);
const HOST = 'iphones14pro-demo.netlify.app';
const SKIP_DIRS = new Set(['.git', 'node_modules', 'fonts', '.netlify']);
const TEXT_EXT = new Set(['.html', '.css', '.js', '.mjs', '.json', '.toml', '.md', '.svg', '.txt', '.xml', '.webmanifest', '']);

const failures = [];
const fail = (file, msg) => failures.push(`${path.relative(ROOT, file) || file}: ${msg}`);

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(p);
  return [p];
});
const files = walk(ROOT);
const textFiles = files.filter(f => TEXT_EXT.has(path.extname(f)) && f !== SELF && !path.basename(f).startsWith('.DS_Store'));

// 1. Old brand and old project names. The HTML keyword rel="apple-touch-icon" is a
//    technical standard (iOS home-screen icon), not a brand mention — the only allowed match.
const oldNames = [['ap', 'ple'], ['iphones', '14pro'], ['iphone', '14pro']].map(p => p.join(''));
for (const f of textFiles) {
  // The current production host keeps its old name until the Netlify site is renamed.
  const text = fs.readFileSync(f, 'utf8').replaceAll('rel="apple-touch-icon"', '').replaceAll(HOST, '');
  for (const name of oldNames) {
    const re = new RegExp(name, 'i');
    const lines = text.split('\n').map((l, i) => re.test(l) ? i + 1 : 0).filter(Boolean);
    if (lines.length) fail(f, `old name "${name}" on line(s) ${lines.join(', ')}`);
  }
  if (path.basename(f).toLowerCase().includes(oldNames[0])) fail(f, 'file name contains old brand');
}
for (const f of files) {
  if (path.relative(ROOT, f).toLowerCase().includes(oldNames[0])) fail(f, 'path contains old brand');
}

// 2. Secrets that must never be in the working tree
const secretPatterns = {
  'Telegram bot token': /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/,
  'AWS key': /\bAKIA[0-9A-Z]{16}\b/,
  'GitHub token': /\bgh[pousr]_[A-Za-z0-9]{36}\b/,
  'Google API key': /\bAIza[0-9A-Za-z_-]{35}\b/,
  'OpenAI/Anthropic key': /\bsk-(ant-)?[A-Za-z0-9_-]{20,}\b/,
  'private key': /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
};
for (const f of textFiles) {
  if (f.endsWith('package-lock.json')) continue;
  const text = fs.readFileSync(f, 'utf8');
  for (const [label, re] of Object.entries(secretPatterns)) if (re.test(text)) fail(f, `possible ${label}`);
}

// 3. HTML pages
const pages = files.filter(f => f.endsWith('.html'));
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i')) || [])[1];
const exists = (from, ref) => {
  const clean = ref.split('#')[0].split('?')[0];
  if (!clean) return true;
  const target = clean.startsWith('/') ? path.join(ROOT, clean) : path.join(path.dirname(from), clean);
  return fs.existsSync(target) && fs.statSync(target).isFile();
};

for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8');
  const tags = html.match(/<[a-z][^>]*>/gi) || [];

  if (!/<html[^>]*\slang="(uk|ru|en)"/.test(html)) fail(f, 'missing/unknown <html lang>');
  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  if (!title) fail(f, 'missing <title>');
  else if (!title.includes('IStore+')) fail(f, '<title> does not contain IStore+');
  if (!/<meta name="description" content="[^"]{50,}"/.test(html)) fail(f, 'missing meta description');
  if (!/<meta name="viewport"/.test(html)) fail(f, 'missing viewport meta');
  if (!/class="(demo-notice|privacy-notice)"/.test(html)) fail(f, 'missing demo/portfolio notice');

  for (const tag of tags) {
    const name = tag.match(/^<([a-z]+)/i)[1].toLowerCase();
    if (name === 'img' && !(attr(tag, 'alt') || '').trim()) fail(f, `<img> without alt: ${tag}`);
    for (const a of ['href', 'src']) {
      const v = attr(tag, a);
      if (v && !/^(https?:|mailto:|tel:|#|data:)/.test(v) && !exists(f, v)) fail(f, `broken ${a}: ${v}`);
    }
    const srcset = attr(tag, 'srcset');
    if (srcset) srcset.split(',').map(s => s.trim().split(/\s+/)[0]).forEach(v => { if (!exists(f, v)) fail(f, `broken srcset: ${v}`); });
    if (name === 'link' && attr(tag, 'rel') === 'alternate') {
      const href = attr(tag, 'href') || '';
      if (!href.startsWith(`https://${HOST}/`)) fail(f, `hreflang URL not on ${HOST}: ${href}`);
    }
    // Strict CSP: no inline styles/handlers, only same-origin scripts
    if (/\sstyle="/i.test(tag)) fail(f, `inline style attribute (blocked by CSP): ${tag}`);
    if (/\son[a-z]+="/i.test(tag)) fail(f, `inline event handler (blocked by CSP): ${tag}`);
    if (name === 'script') {
      const src = attr(tag, 'src');
      if (!src) fail(f, 'inline <script> (blocked by CSP)');
      else if (/^https?:/.test(src)) fail(f, `external script: ${src}`);
    }
    if (name === 'a' && attr(tag, 'target') === '_blank' && !/noopener/.test(attr(tag, 'rel') || '')) fail(f, `target=_blank without noopener: ${tag}`);
    // Demo-only forms: nothing can be submitted anywhere
    if (name === 'form') {
      if (attr(tag, 'data-form') !== 'demo') fail(f, `form is not marked data-form="demo": ${tag}`);
      if (attr(tag, 'method')) fail(f, `form has method: ${tag}`);
      const action = attr(tag, 'action') || '';
      if (action && !action.startsWith('#')) fail(f, `form action is not a local anchor: ${action}`);
      if (/\sdata-netlify|netlify-honeypot/i.test(tag)) fail(f, 'Netlify Forms enabled on a demo form');
    }
    if (['input', 'select', 'textarea'].includes(name) && attr(tag, 'name')) fail(f, `form field has name= (would be submittable): ${tag}`);
    if (name === 'input' && /type="(password|email)"|autocomplete="cc-/i.test(tag)) fail(f, `sensitive input type: ${tag}`);
  }
  if (/<style[\s>]/i.test(html)) fail(f, 'inline <style> (blocked by CSP)');
}

// 4. Netlify security headers
const toml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
for (const needle of ["Content-Security-Policy", "form-action 'none'", "connect-src 'none'", "script-src 'self'", "frame-ancestors 'none'",
  'X-Content-Type-Options = "nosniff"', 'Referrer-Policy', 'Permissions-Policy']) {
  if (!toml.includes(needle)) fail(path.join(ROOT, 'netlify.toml'), `missing ${needle}`);
}
if (fs.existsSync(path.join(ROOT, 'netlify', 'functions'))) fail(ROOT, 'serverless functions present — demo site must not process data');

if (failures.length) {
  console.error(`✗ ${failures.length} problem(s):\n  ` + failures.join('\n  '));
  process.exit(1);
}
console.log(`✓ all checks passed (${pages.length} pages, ${textFiles.length} text files)`);
