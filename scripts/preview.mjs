/** Packs the web build into one page that can be shared as a preview: node scripts/preview.mjs out.html */
import fs from 'node:fs';
import path from 'node:path';

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
const files = walk('dist'), entry = files.filter((f) => /entry-.*\.js$/.test(f)), other = files.filter((f) => f.endsWith('.js') && !/entry-/.test(f));
if (entry.length !== 1 || other.length) throw Error(`Expected one script, found ${entry.length} and ${other.length} more`);
let js = fs.readFileSync(entry[0], 'utf8');
const mime = { '.ttf': 'font/ttf', '.png': 'image/png' };
for (const f of files.filter((x) => mime[path.extname(x)])) { const url = '/' + path.relative('dist', f).split(path.sep).join('/'); if (js.includes(url)) js = js.split(url).join(`data:${mime[path.extname(f)]};base64,${fs.readFileSync(f).toString('base64')}`); }
const css = (fs.readFileSync('dist/index.html', 'utf8').match(/<style[^>]*>[\s\S]*?<\/style>/g) || []).join('');
fs.writeFileSync(process.argv[2], `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>CalInbox app preview</title><meta name="claude:search" content="A working preview of a family calendar app. Open the sample family or set up your own, paste a school message, check the event it finds, sort lifts, and try the calendar, shopping, meals and chores. White ground with one bright colour for each person."><meta name="viewport" content="width=device-width,initial-scale=1">${css}</head><body><div id="root"></div><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`);
console.log((fs.statSync(process.argv[2]).size / 1e6).toFixed(2) + ' MB');
