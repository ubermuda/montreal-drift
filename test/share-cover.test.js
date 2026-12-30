import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the README and social cards use one public PNG with accurate dimensions and alt text', () => {
  const readme = readFileSync('README.md', 'utf8');
  const html = readFileSync('city.html', 'utf8');
  const tags = new Map(Array.from(html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]+)"/g), m => [m[1], m[2]]));
  const image = new URL(tags.get('og:image'));
  assert.equal(image.origin, 'https://montreal-drift.pages.dev');
  assert.equal(tags.get('twitter:image'), image.href);
  assert.equal(tags.get('twitter:card'), 'summary_large_image');
  assert.ok(tags.get('og:image:alt'));
  assert.equal(tags.get('twitter:image:alt'), tags.get('og:image:alt'));
  const path = 'public' + image.pathname;
  assert.equal(readme.match(/!\[[^\]]+\]\(([^)]+)\)/)?.[1], path);
  const png = readFileSync(path);
  assert.equal(tags.get('og:image:type'), 'image/png');
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.equal(png.readUInt32BE(16), Number(tags.get('og:image:width')));
  assert.equal(png.readUInt32BE(20), Number(tags.get('og:image:height')));
});
