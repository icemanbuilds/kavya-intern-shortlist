// Bundles data/*.json into data/bundle.js so index.html works from file:// and GitHub Pages.
// Run: node build.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const read = (f) => {
  const p = `data/${f}`;
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); }
  catch (e) { console.warn(`skip ${p}: ${e.message}`); return null; }
};

const bundle = {
  base: read('applicants.json'),
  gemini: read('gemini-take.json'),
  deepseek: read('deepseek-review.json'),
  youtube: read('media-youtube.json'),
  web: read('media-web.json'),
  builtAt: new Date().toISOString(),
};

writeFileSync('data/bundle.js', `window.SHORTLIST = ${JSON.stringify(bundle, null, 1)};\n`);
const have = Object.entries(bundle).filter(([, v]) => v).map(([k]) => k).join(', ');
console.log(`data/bundle.js written (${have})`);
