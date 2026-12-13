import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/rebuild-vnr.mjs /path/to/generated');

const decode = (value) => value
  .replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const escape = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const cleanText = (value) => decode(value.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const round = (n) => Math.round(n * 1000) / 1000;

const xml = fs.readFileSync(path.join(source, 'full/pages.xml'), 'utf8');
const xmlPages = [...xml.matchAll(/<page number="(\d+)"[^>]*height="(\d+)" width="(\d+)">([\s\S]*?)<\/page>/g)];
const bbox = fs.readFileSync(path.join(source, 'bbox.html'), 'utf8');
const bboxPages = [...bbox.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)];
const pageText = fs.readFileSync(path.join(source, 'layout.txt'), 'utf8').split('\f');
if (xmlPages.length !== 215 || bboxPages.length !== 215) throw new Error(`Expected 215 pages, got ${xmlPages.length}/${bboxPages.length}`);

const wordPages = bboxPages.map((match) => {
  const width = Number(match[1]), height = Number(match[2]);
  return [...match[3].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/word>/g)].map((word) => [
    decode(word[5]), round(Number(word[1]) / width * 100), round(Number(word[2]) / height * 100),
    round((Number(word[3]) - Number(word[1])) / width * 100), round((Number(word[4]) - Number(word[2])) / height * 100),
  ]);
});
fs.writeFileSync(path.join(root, 'vnr/search-data.js'), `const wordPages=${JSON.stringify(wordPages)};\n`);

const old = fs.readFileSync(path.join(root, 'vnr/index.html'), 'utf8');
const prefix = old.slice(0, old.indexOf('<section class="page"'))
  .replaceAll('max="207"', 'max="215"').replaceAll('/ 207', '/ 215').replaceAll('v=3.0.36', 'v=3.0.37');
const suffix = old.slice(old.indexOf('<script src="search-data.js'))
  .replaceAll('v=3.0.36', 'v=3.0.37');
let body = '';
let internal = 0, external = 0;
for (let i = 0; i < xmlPages.length; i++) {
  const [, pageNo, xmlHeight, xmlWidth, content] = xmlPages[i];
  const width = Number(xmlWidth), height = Number(xmlHeight);
  const renderedWidth = width > height ? 1474 : 1042;
  const renderedHeight = width > height ? 1042 : 1474;
  const links = [];
  for (const text of content.matchAll(/<text top="(\d+)" left="(\d+)" width="(\d+)" height="(\d+)"[^>]*>([\s\S]*?)<\/text>/g)) {
    const hrefs = [...text[5].matchAll(/<a href="([^"]+)"/g)].map((m) => decode(m[1]));
    if (!hrefs.length) continue;
    const href = hrefs[0];
    const label = escape(cleanText(text[5]) || 'Перейти по ссылке');
    const style = `left:${round(Number(text[2]) / width * 100)}%;top:${round(Number(text[1]) / height * 100)}%;width:${round(Number(text[3]) / width * 100)}%;height:${round(Number(text[4]) / height * 100)}%`;
    if (/^pages\.html#\d+$/.test(href)) {
      const target = Number(href.split('#')[1]);
      links.push(`<a class="link-hotspot" style="${style}" onclick="jumpPage(${target});return false" aria-label="${label}"></a>`);
      internal++;
    } else if (/^(https?:|mailto:)/.test(href)) {
      const handlerUrl = JSON.stringify(href).replaceAll('"', '&quot;');
      links.push(`<a class="link-hotspot" style="${style}" onclick="openExternal(${handlerUrl});return false" aria-label="${label}"></a>`);
      external++;
    }
  }
  const text = escape((pageText[i] || '').trim());
  body += `<section class="page" id="page-${pageNo}">${links.join('')}<img src="pages/${String(pageNo).padStart(3, '0')}.jpg" width="${renderedWidth}" height="${renderedHeight}" decoding="async" loading="lazy" alt="Страница ${pageNo} регламента"><div class="search-text">${text}\n</div></section><div class="page-label">${pageNo} / 215</div>`;
}
fs.writeFileSync(path.join(root, 'vnr/index.html'), prefix + body + suffix);
console.log(JSON.stringify({ pages: xmlPages.length, words: wordPages.reduce((n, p) => n + p.length, 0), internal, external }));
