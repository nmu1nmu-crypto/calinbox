// Builds the website into dist-site: a front page, privacy, terms and help, plus the web app that opens sitter links.
// Run `npm run build:web` first, then: node scripts/site.mjs
import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const brand = readFileSync('src/brand.ts', 'utf8'), get = (k) => brand.match(new RegExp(`${k}: '([^']+)'`))[1];
const name = get('name'), contact = get('contact'), legal = JSON.parse(readFileSync('src/data/legal.json', 'utf8'));
const fill = (t) => t.replaceAll('{name}', name).replaceAll('{contact}', `<a href="mailto:${contact}">${contact}</a>`);
const FONT = '@font-face{font-family:Onest;font-weight:400;src:url(/fonts/400.ttf);font-display:swap}@font-face{font-family:Onest;font-weight:700;src:url(/fonts/700.ttf);font-display:swap}';
const CSS = `${FONT}*{box-sizing:border-box}body{margin:0;background:#fff;color:#14211D;font:17px/1.55 Onest,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-text-size-adjust:100%}
a{color:inherit;text-underline-offset:.2em}:focus-visible{outline:3px solid #14211D;outline-offset:3px;border-radius:6px}h1,h2,p{margin:0}h1{font-size:clamp(2.3rem,1.5rem + 3.4vw,3.9rem);line-height:1.05;letter-spacing:-.025em;text-wrap:balance}h2{font-size:1.25rem;letter-spacing:-.01em}
header,main,footer{max-width:1080px;margin:0 auto;padding-inline:24px}header{display:flex;align-items:center;min-height:84px}.logo{display:flex;gap:12px;align-items:center;font-size:22px;font-weight:700;letter-spacing:-.02em;text-decoration:none}.logo img{border-radius:10px;display:block}
.hero{display:grid;grid-template-columns:1.1fr 1fr;gap:56px;align-items:center;padding-block:32px 72px}.lede{font-size:1.25rem;color:#51605B;margin-top:18px;max-width:28em}.note{display:inline-block;margin-top:28px;background:#E9EFEC;border-radius:14px;padding:14px 20px;font-weight:700}
.phone{justify-self:center;width:min(100%,320px);border:8px solid #14211D;border-radius:44px;overflow:hidden}.phone img{display:block;width:100%;height:auto}
.doc{max-width:720px;padding-block:24px 72px}.doc h1{font-size:clamp(2rem,1.5rem + 2vw,2.9rem)}.doc .when{color:#51605B;margin-top:10px}.doc h2{margin:32px 0 6px}
footer{border-top:1px solid #DCE3E0;padding-block:28px 44px;font-size:15px;color:#51605B}footer nav{display:flex;flex-wrap:wrap;gap:4px 24px}footer a{padding-block:10px}
@media(max-width:800px){.hero{grid-template-columns:1fr;gap:40px}}`;
const page = (title, body) => `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><link rel="icon" href="/logo.png"><style>${CSS}</style></head>
<body><header><a class="logo" href="/"><img src="/logo.png" width="40" height="40" alt="">${name}</a></header>
<main>${body}</main>
<footer><nav><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/help">Help</a><a href="mailto:${contact}">Contact</a></nav></footer></body></html>
`;
const doc = (part, title, when) => page(`${title} | ${name}`, `<div class="doc"><h1>${title}</h1>${when ? `<p class="when">Last updated ${legal.updated}</p>` : ''}${legal[part].map(([t, d]) => `<h2>${t}</h2><p>${fill(d)}</p>`).join('\n')}</div>`);

const out = 'dist-site';
rmSync(out, { recursive: true, force: true }); cpSync('dist', out, { recursive: true });
renameSync(`${out}/index.html`, `${out}/app.html`);
mkdirSync(`${out}/fonts`);
for (const [w, f] of [['400', '400Regular/Onest_400Regular'], ['700', '700Bold/Onest_700Bold']]) cpSync(`node_modules/@expo-google-fonts/onest/${f}.ttf`, `${out}/fonts/${w}.ttf`);
cpSync('supabase/templates/logo-email.png', `${out}/logo.png`); cpSync('site/today.png', `${out}/today.png`);
writeFileSync(`${out}/index.html`, page(`${name}: everyone’s day, side by side`, `<div class="hero"><div><h1>Everyone’s day, side by side</h1><p class="lede">Share a school message or photograph a letter. ${name} finds the date, you check it, and the whole family knows the plan.</p><p class="note">In testing now. Not in the app stores yet.</p></div><div class="phone"><img src="/today.png" width="804" height="1748" alt="The Today screen, with a column for each person in the family"></div></div>`));
writeFileSync(`${out}/privacy.html`, doc('privacy', 'Privacy', true)); writeFileSync(`${out}/terms.html`, doc('terms', 'Terms of use', true)); writeFileSync(`${out}/help.html`, doc('help', 'Help'));
writeFileSync(`${out}/404.html`, page(`Page not found | ${name}`, '<div class="doc"><h1>Page not found</h1><p class="when">Check the link and try again.</p></div>'));
// Only sitter links open the web app. They carry a secret, so other sites never learn the address.
writeFileSync(`${out}/.htaccess`, `Options -Indexes -MultiViews
ErrorDocument 404 /404.html
RewriteEngine On
RewriteRule (^|/)\\.git - [R=404,L]
RewriteCond %{HTTPS} !=on
RewriteCond %{HTTP:X-Forwarded-Proto} !=https
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
RewriteRule ^s/[^/]+/?$ /app.html [L]
RewriteRule ^(privacy|terms|help)/?$ /$1.html [L]
<IfModule mod_headers.c>
Header set X-Content-Type-Options "nosniff"
Header set Referrer-Policy "no-referrer"
Header set X-Frame-Options "DENY"
</IfModule>
`);
