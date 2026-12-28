// npm run check [folder name]: is every building and texture, or just this one, ready for the game?
import { buildings, textures, checkBuilding, checkTexture } from './buildings.mjs';

const only = process.argv[2]?.replace(/^(buildings|textures)\//, '').replace(/\/$/, ''); let bad = 0; let seen = 0;
const tell = (what, problems, note = '') => { seen++; console.log(`${problems.length ? '✗' : '✓'} ${what}${note}`); for (const p of problems) { bad++; console.log(`    ${p}`); } };
for (const slug of textures()) if (!only || only === slug) tell(`textures/${slug}`, checkTexture(slug));
for (const slug of buildings()) if (!only || only === slug) { const facts = {}; const problems = await checkBuilding(slug, facts); tell(`buildings/${slug}`, problems, facts.top ? `  (${facts.triangles} triangles, ${facts.top.toFixed(1)} m tall)` : ''); }
if (!seen) { console.log(only ? `There is no building or texture called ${only}` : 'Nothing to check'); process.exitCode = only ? 1 : 0; }
if (bad) process.exitCode = 1;
