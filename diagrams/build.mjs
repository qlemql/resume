// Builds the case diagrams with Archify, moves the shared viewer runtime into cacheable files,
// and adds the cinema skin.
// Usage (from output/public-resume-preview): node diagrams/build.mjs <path-to-archify/bin/archify.mjs>
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const archify = process.argv[2];
if (!archify) throw new Error('Pass the path to archify/bin/archify.mjs');

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const run = args => execFileSync(process.execPath, [archify, ...args], {stdio: 'inherit', cwd: path.dirname(root)});

// Archify refuses to overwrite browser evidence that belongs to an older artifact.
fs.rmSync(path.join(root, 'build'), {recursive: true, force: true});
fs.rmSync(path.join(root, 'runtime'), {recursive: true, force: true});
fs.mkdirSync(path.join(root, 'runtime'));

const diagrams = [['case-loop', 'sequence'], ['case-ack', 'sequence'], ['case-bot', 'workflow']];
const skin = '<link rel="stylesheet" href="cinema-skin.css"><script src="cinema-skin.js"></script>';

// Every diagram inlines the same viewer script, stylesheet and font (about 0.85MB). As separate
// content-hashed files they are downloaded once and reused by the other diagrams and the full view.
const SHARED_MIN = 50_000;
function externalize(html) {
  return html.replace(/<(script|style)((?:\s+id="archify-fonts")?)>([\s\S]*?)<\/\1>/g, (block, tag, attrs, body) => {
    if (body.length < SHARED_MIN) return block;
    const ext = tag === 'script' ? 'js' : 'css';
    const name = crypto.createHash('sha256').update(body).digest('hex').slice(0, 12) + '.' + ext;
    const file = path.join(root, 'runtime', name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, body);
    if (tag === 'script') return `<script src="runtime/${name}"></script>`;
    // The viewer's export code reads #archify-fonts; export is hidden, but the lookup must not fail.
    return `<link rel="stylesheet" href="runtime/${name}">` + (attrs ? '<style id="archify-fonts"></style>' : '');
  });
}

for (const [name, type] of diagrams) {
  run(['finalize', type, `diagrams/src/${name}.${type}.json`, `diagrams/build/${name}.html`, '--quality', 'showcase']);
  const html = externalize(fs.readFileSync(path.join(root, 'build', name + '.html'), 'utf8'));
  const at = html.indexOf('</head>');
  if (at < 0) throw new Error(name + ': no </head>');
  fs.writeFileSync(path.join(root, name + '.html'), html.slice(0, at) + skin + html.slice(at));
}

// cinema.js warms the cache with these files once the reader heads toward the case studies.
const runtime = fs.readdirSync(path.join(root, 'runtime')).sort();
fs.writeFileSync(path.join(root, 'runtime', 'manifest.json'), JSON.stringify(runtime) + '\n');
