/**
 * Guilloche: the interlaced line work engraved on banknotes, drawn on a canvas.
 * Every number that shapes the pattern comes from the seed, so one receipt hash
 * always gives one pattern and a different hash gives a visibly different one.
 */
const TAU = Math.PI * 2;

const bytesFrom = (seed) => {
  if (/^[0-9a-f]{64}$/i.test(seed)) return seed.match(/../g).map((h) => parseInt(h, 16));
  // Not a hash (an account id, for example): spread it over 32 bytes. Decoration only.
  let h = 2166136261;
  return Array.from({ length: 32 }, (_, i) => {
    for (const c of `${i}${seed}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 13) & 255;
  });
};

export function patternFrom(seed) {
  const b = bytesFrom(String(seed));
  const pick = (i, min, max) => min + (b[i % 32] / 255) * (max - min);
  const whole = (i, min, max) => min + (b[i % 32] % (max - min + 1));
  return {
    bands: [
      { petals: whole(0, 5, 9), strands: 11, r: pick(1, 0.7, 0.78), amp: pick(2, 0.13, 0.21), mod: whole(3, 2, 5), tint: 0 },
      { petals: whole(4, 9, 16), strands: 9, r: pick(5, 0.42, 0.52), amp: pick(6, 0.09, 0.16), mod: whole(7, 3, 7), tint: 1 },
      { petals: whole(8, 4, 8), strands: 7, r: pick(9, 0.2, 0.27), amp: pick(10, 0.07, 0.13), mod: whole(11, 2, 4), tint: 2 },
    ],
    turn: pick(12, 0, TAU),
    wave: { f: pick(13, 0.008, 0.014), a: pick(14, 7, 13), step: pick(15, 0.24, 0.42) },
  };
}

/**
 * drawn   0..1  how much of the line work has been engraved
 * bloom   0..1  how open the petals are (0 folds them into plain rings)
 * jolt    0..1  how hard the pattern is being knocked out of register
 */
export function drawGuilloche(ctx, w, h, pattern, { drawn = 1, bloom = 1, jolt = 0, phase = 0, cx = 0.5, cy = 0.5, size = 0.48, field = false, inks, weight = 0.7 }) {
  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = weight;
  ctx.lineJoin = 'round';
  const x0 = w * cx;
  const y0 = h * cy;
  const R = Math.min(w, h) * size;

  if (field) {
    const { f, a, step } = pattern.wave;
    ctx.strokeStyle = inks[0];
    ctx.globalAlpha = 0.26;
    const gap = 9;
    for (let j = -2; j * gap < h + 24; j++) {
      ctx.beginPath();
      const end = w * drawn;
      for (let x = 0; x <= end; x += 6) {
        const d = Math.hypot(x - x0, j * gap - y0) / R;
        const ripple = jolt * 15 * Math.sin(d * 11 - phase * 5) * Math.exp(-d * 0.9);
        const y = j * gap + a * Math.sin(x * f + j * step + phase * 0.3) + ripple;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 0.85;
  for (const band of pattern.bands) {
    ctx.strokeStyle = inks[band.tint];
    const points = 90 + band.petals * 22;
    const last = Math.max(1, Math.round(points * drawn));
    for (let k = 0; k < band.strands; k++) {
      const shift = (k / band.strands) * TAU;
      ctx.beginPath();
      for (let i = 0; i <= last; i++) {
        const t = (i / points) * TAU;
        const swell = 0.62 + 0.38 * Math.cos(band.mod * t + pattern.turn);
        const knock = jolt * 0.16 * Math.sin(t * 7 + k * 2.4 + phase * 6) * Math.sin(t * 3 - phase * 4);
        const r = R * (band.r + bloom * band.amp * Math.cos(band.petals * t + shift + phase * 0.4) * swell + knock);
        const x = x0 + r * Math.cos(t);
        const y = y0 + r * Math.sin(t);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}
