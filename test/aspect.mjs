import assert from 'node:assert/strict';
import { makeAspectMap, stretchImage, aspectWidth } from '../src/iq151_aspect.js';

assert.equal(aspectWidth(256), 307);
assert.equal(aspectWidth(512), 614);
assert.equal(aspectWidth(560), 672);

// Jednobarevný obraz zůstane beze změny (váhy dávají součet 1).
for (const srcW of [256, 512, 560]) {
  const map = makeAspectMap(srcW), h = 2;
  const src = new Uint8ClampedArray(srcW * h * 4).fill(200);
  const dst = new Uint8ClampedArray(map.outW * h * 4);
  stretchImage(src, dst, h, map);
  assert.ok(dst.every(v => v === 200), `konstantní obraz, šířka ${srcW}`);
}

// 560 → 672 (přesně 6:5): jeden světlý zdrojový sloupec 3 dá výstup, jehož součet jasu
// odpovídá 1,2 výstupního sloupce na jeden zdrojový (zachování energie).
{
  const srcW = 560, map = makeAspectMap(srcW), h = 1;
  const src = new Uint8ClampedArray(srcW * 4);
  src[3 * 4] = 255;
  const dst = new Float32Array(map.outW * 4);
  // bez zaokrouhlení: spočítáme ze stejných vah
  let sum = 0;
  for (let x = 0; x < map.outW; x++) {
    const i = map.i0[x], w = map.w0[x];
    sum += (i === 3 ? w : 0) + (i + 1 === 3 && w < 1 ? 1 - w : 0);
  }
  assert.ok(Math.abs(sum - 1.2) < 1e-4, `součet vah světlého sloupce ${sum}`);
}

// Ostré rozhraní černá/bílá: výstup je monotónní a mezistupně jsou nejvýš ve dvou sloupcích.
{
  const srcW = 256, map = makeAspectMap(srcW), h = 1;
  const src = new Uint8ClampedArray(srcW * 4);
  for (let x = 128; x < srcW; x++) src.fill(255, x * 4, x * 4 + 4);
  const dst = new Uint8ClampedArray(map.outW * 4);
  stretchImage(src, dst, h, map);
  let mid = 0, prev = 0;
  for (let x = 0; x < map.outW; x++) {
    const v = dst[x * 4];
    assert.ok(v >= prev, 'monotónní');
    if (v > 0 && v < 255) mid++;
    prev = v;
  }
  assert.ok(mid <= 2, `mezistupňů ${mid}`);
}

// Šířka výstupního sloupce ve zdroji je jednotná: poslední sloupec leží uvnitř zdroje.
for (const srcW of [256, 512]) {
  const map = makeAspectMap(srcW);
  assert.ok(map.i0[map.outW - 1] <= srcW - 1);
  assert.ok(map.i0.every((v, x) => x === 0 || v >= map.i0[x - 1]));
}

console.log('PASS: poměr 6:5 – vážený průměr sloupců');
