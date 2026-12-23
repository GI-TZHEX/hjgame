#!/usr/bin/env node
/* 极简 Markdown → HTML（只管本项目文档用到的语法） */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [, , mdPath, outPdf] = process.argv;
if (!mdPath || !outPdf) { console.error('usage: node md2pdf.js <in.md> <out.pdf>'); process.exit(1); }
const md = fs.readFileSync(mdPath, 'utf8');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
const splitRow = s => s.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim());

function convert(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out = []; let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) { i++; const buf = []; while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; } i++; out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>'); continue; }
    let m = line.match(/^(#{1,4})\s+(.*)$/);
    if (m) { const lv = m[1].length; out.push(`<h${lv}>` + inline(m[2]) + `</h${lv}>`); i++; continue; }
    if (/^\s*---+\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s\-:|]+\|?\s*$/.test(lines[i + 1])) {
      const heads = splitRow(line); i += 2; const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
      out.push('<table><thead><tr>' + heads.map(h => '<th>' + inline(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'); continue;
    }
    if (/^\s*[-*]\s+/.test(line)) { const items = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(inline(lines[i].replace(/^\s*[-*]\s+/, ''))); i++; } out.push('<ul>' + items.map(t => '<li>' + t + '</li>').join('') + '</ul>'); continue; }
    if (/^\s*\d+\.\s+/.test(line)) { const items = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(inline(lines[i].replace(/^\s*\d+\.\s+/, ''))); i++; } out.push('<ol>' + items.map(t => '<li>' + t + '</li>').join('') + '</ol>'); continue; }
    if (/^>\s?/.test(line)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(inline(lines[i].replace(/^>\s?/, ''))); i++; } out.push('<blockquote>' + buf.join('<br>') + '</blockquote>'); continue; }
    if (!line.trim()) { i++; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\||\s*[-*]\s+|\s*\d+\.\s+|>\s?|---)/.test(lines[i])) { para.push(inline(lines[i])); i++; }
    if (para.length) out.push('<p>' + para.join('<br>') + '</p>'); else i++;
  }
  return out.join('\n');
}

const body = convert(md);
const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(path.basename(mdPath))}</title>
<style>
@page { size: A4; margin: 16mm 14mm; }
* { box-sizing: border-box; }
body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; color: #1c2030; font-size: 10.2pt; line-height: 1.65; margin: 0; }
h1 { font-size: 22pt; color: #0e6b5a; border-bottom: 2.5px solid #0e6b5a; padding-bottom: 6px; margin: 0 0 14px; letter-spacing: 1px; }
h2 { font-size: 15pt; color: #0e6b5a; border-left: 5px solid #2fb894; padding-left: 8px; margin: 20px 0 8px; page-break-after: avoid; }
h3 { font-size: 12.2pt; color: #a0601a; margin: 14px 0 6px; page-break-after: avoid; }
h4 { font-size: 10.8pt; margin: 10px 0 4px; }
p { margin: 5px 0; }
ul, ol { margin: 4px 0 8px; padding-left: 20px; }
li { margin: 2px 0; }
code { background: #eef2f7; border: 1px solid #dbe2ea; border-radius: 3px; padding: 0 4px; font-family: Consolas, "Courier New", monospace; font-size: 9pt; }
pre { background: #f5f7fb; border: 1px solid #dbe2ea; border-radius: 6px; padding: 9px 11px; white-space: pre-wrap; word-break: break-word; page-break-inside: avoid; }
pre code { background: none; border: 0; padding: 0; font-size: 8.6pt; line-height: 1.5; }
blockquote { margin: 6px 0; padding: 6px 12px; background: #f3faf8; border-left: 4px solid #2fb894; color: #2b3a36; }
blockquote p { margin: 0; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.2pt; page-break-inside: avoid; }
th { background: #e8f4f1; text-align: left; }
th, td { border: 1px solid #c6d2d6; padding: 4px 7px; vertical-align: top; }
hr { border: 0; border-top: 1px solid #cdd6df; margin: 16px 0; }
a { color: #0b6e8c; text-decoration: none; }
strong { color: #10221e; }
</style></head><body>${body}</body></html>`;

const htmlPath = outPdf.replace(/\.pdf$/i, '.html');
const htmlTmp = path.join(require('os').tmpdir(), 'md2pdf_' + Date.now() + '.html');
fs.writeFileSync(htmlTmp, html, 'utf8');
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
try {
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf=' + outPdf, '--virtual-time-budget=3000', '--user-data-dir=' + path.join(require('os').tmpdir(), 'chrome-md2pdf'), 'file:///' + htmlTmp.replace(/\\/g, '/')], { stdio: 'ignore', timeout: 90000 });
} catch (e) { console.error('chrome failed: ' + e.message); process.exit(1); }
if (fs.existsSync(htmlPath)) fs.unlinkSync(htmlPath);
console.log('PDF_OK ' + outPdf + ' ' + fs.statSync(outPdf).size + ' bytes');
