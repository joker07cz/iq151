// Poměr bodu 6:5: vodorovné roztažení obrazu 1,2× s váženým průměrem sloupců.
// Výstupní sloupec x pokrývá v souřadnicích zdroje úsek [x·srcW/outW, (x+1)·srcW/outW);
// jeho barva je průměr zdrojových sloupců vážený překryvem. Protože se roztahuje,
// úsek zasahuje nejvýš do dvou zdrojových sloupců.
export const ASPECT_X = 6 / 5;

export function aspectWidth(srcW) { return Math.round(srcW * ASPECT_X); }

// Předpočítané indexy a váhy: výstup x = w0[x]·zdroj[i0[x]] + (1−w0[x])·zdroj[i0[x]+1]
export function makeAspectMap(srcW, outW = aspectWidth(srcW)) {
  const i0 = new Uint16Array(outW), w0 = new Float32Array(outW);
  const step = srcW / outW;
  for (let x = 0; x < outW; x++) {
    const a = x * step, b = a + step, i = Math.floor(a);
    const end = Math.min(i + 1, srcW);                 // konec prvního zdrojového sloupce
    const first = Math.min(b, end) - a;                // překryv s prvním sloupcem
    i0[x] = Math.min(i, srcW - 1);
    w0[x] = i + 1 >= srcW ? 1 : first / step;
  }
  return { srcW, outW, i0, w0 };
}

// RGBA zdroj (srcW × h) → RGBA cíl (outW × h).
export function stretchImage(src, dst, h, map) {
  const { srcW, outW, i0, w0 } = map;
  for (let y = 0; y < h; y++) {
    const so = y * srcW * 4, d0 = y * outW * 4;
    for (let x = 0; x < outW; x++) {
      const a = so + i0[x] * 4, w = w0[x], d = d0 + x * 4;
      if (w >= 1) {
        dst[d] = src[a]; dst[d + 1] = src[a + 1]; dst[d + 2] = src[a + 2]; dst[d + 3] = src[a + 3];
      } else {
        const v = 1 - w, b = a + 4;
        dst[d]     = src[a]     * w + src[b]     * v + 0.5;
        dst[d + 1] = src[a + 1] * w + src[b + 1] * v + 0.5;
        dst[d + 2] = src[a + 2] * w + src[b + 2] * v + 0.5;
        dst[d + 3] = src[a + 3] * w + src[b + 3] * v + 0.5;
      }
    }
  }
}
