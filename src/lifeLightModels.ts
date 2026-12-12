// Lotka–Volterra in model time units. The positive equilibrium is (40, 16).
const preyRate = (n: number, p: number) => n * (0.4 - 0.025 * p);
const predatorRate = (n: number, p: number) => p * (0.008 * n - 0.32);
const step = 1 / 24;
export const duration = 40;

export function populationModel(prey: number, predators: number) {
  let n = prey, p = predators;
  const samples = [{time: 0, n, p}];
  let preyPeak: number | undefined, predatorPeak: number | undefined;

  for (let i = 0; i < duration / step; i++) {
    // Integrate both populations together using fourth-order Runge–Kutta.
    const a = preyRate(n, p), b = predatorRate(n, p);
    const c = preyRate(n + step*a/2, p + step*b/2), d = predatorRate(n + step*a/2, p + step*b/2);
    const e = preyRate(n + step*c/2, p + step*d/2), f = predatorRate(n + step*c/2, p + step*d/2);
    const nextN = n + step * (a + 2*c + 2*e + preyRate(n + step*e, p + step*f)) / 6;
    const nextP = p + step * (b + 2*d + 2*f + predatorRate(n + step*e, p + step*f)) / 6;
    // A peak occurs when a growth rate crosses zero from above. Interpolate
    // the crossing, then mark only the first matched pair in the window.
    if (p <= 16 && nextP > 16 && preyPeak === undefined)
      preyPeak = step * (i + (16 - p) / (nextP - p));
    if (n >= 40 && nextN < 40 && preyPeak !== undefined && predatorPeak === undefined)
      predatorPeak = step * (i + (40 - n) / (nextN - n));
    n = nextN;
    p = nextP;
    samples.push({time: (i + 1) * step, n, p});
  }
  const peaks = preyPeak === undefined || predatorPeak === undefined
    ? null : {prey: preyPeak, predators: predatorPeak, lag: predatorPeak - preyPeak};
  return {samples, peaks};
}

// Two symmetric discrete score distributions. Each shaded bar represents
// one score, so the areas in the plot and the displayed rates agree exactly.
const distribution = (center: number) => {
  const weights = Array.from({length: 100}, (_, i) => Math.exp(-0.5 * ((i + 0.5 - center) / 14) ** 2));
  const total = weights.reduce((a, b) => a + b);
  return weights.map(w => w / total);
};
export const noise = distribution(35), signal = distribution(65);
export function detectionModel(threshold: number) {
  const miss = signal.slice(0, threshold).reduce((a, b) => a + b, 0);
  const falseAlarm = noise.slice(threshold).reduce((a, b) => a + b, 0);
  return {miss, falseAlarm};
}

// Synthetic constant-height scan of a periodic electronic density at fixed bias.
// The reference current is 100 pA at a maximum, 0.50 nm above the surface.
export function tipCurrent(gapNm: number, position: number) {
  const density = 0.1 + 0.9 * Math.sin(position * Math.PI / 20) ** 4;
  return 100 * density * Math.exp(-20 * (gapNm - 0.50));
}

export const imageWidth = 40, imageHeight = 32;
const gray = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

// Original grayscale test patterns with different spatial frequencies.
function pixel(scene: number, x: number, y: number) {
  if (scene === 0) {
    // Moonlit skyline with one-pixel windows and a broken reflection.
    if (y > 24) {
      const ripple = Math.sin(0.8*x + 6*y*y);
      return Math.abs(x - 29 + 3*ripple) < 4 ? 164 + 55*ripple : 48 + 22*ripple;
    }
    if (Math.hypot(x - 29, y - 8) < 5.4) return 246;
    const roof = [16,11,14,6,10,18,15,20,17,13][Math.floor(x / 4)];
    if (y >= roof) return x%2 && y%2 && (x*y)%7 > 3 ? 213 : 16 + 8*Math.floor(x / 4)%21;
    return 54 + 5*y;
  }
  if (scene === 1) {
    // A zone plate with progressively finer rings.
    return 128 + 108 * Math.cos(0.085 * ((x - 19.5)**2 + (y - 15.5)**2));
  }
  // Ridgelines and fading mist under a crescent.
  if (y > 26 - x*0.22 + 2*Math.sin(x/4)) return 18 + 0.6*x;
  if (y > 11 + Math.abs(x-8)*0.66 + Math.sin(x)) return 54 + 2.1*y;
  if (y > 9 + Math.abs(x-25)*0.76 + Math.sin(x*0.7)) return 95 + 1.7*y;
  if (Math.hypot(x-15,y-6) < 4.8 && Math.hypot(x-17,y-5) > 4.1) return 249;
  return 84 + 6*y + x*0.6;
}

const indices = Array.from({length: 64}, (_, i) => i);
const cosine = (k: number, x: number) => k === 0 ? Math.SQRT1_2 / 2 : Math.cos((2*x + 1)*k*Math.PI/16) / 2;
// Each row is a normalized 8×8 cosine pattern. Its transpose reconstructs the block.
const basis = indices.map(k => indices.map(i =>
  cosine(k%8, i%8) * cosine(Math.floor(k/8), Math.floor(i/8))));

export function compressionModel(strength: number, scene: number) {
  const source = Array.from({length: imageWidth*imageHeight},
    (_, i) => gray(pixel(scene, i%imageWidth, Math.floor(i/imageWidth))));
  const output = new Array<number>(source.length);
  let details = 0;
  for (let y = 0; y < imageHeight; y += 8) {
    for (let x = 0; x < imageWidth; x += 8) {
      const positions = indices.map(i => (y + Math.floor(i/8))*imageWidth + x + i%8);
      const block = positions.map(i => source[i] - 128);
      const restored = new Array<number>(64).fill(128);
      basis.forEach((pattern, k) => {
        const coefficient = pattern.reduce((sum, v, i) => sum + v * block[i], 0);
        // Coarser rounding for high frequencies, as in JPEG. No entropy coding.
        const quantum = strength * (1 + (k%8 + Math.floor(k/8))/4);
        const value = quantum * Math.round(coefficient / quantum);
        if (value === 0) return;
        if (k !== 0) details++;
        pattern.forEach((v, i) => restored[i] += value*v);
      });
      positions.forEach((pos, i) => output[pos] = gray(restored[i]));
    }
  }
  const error = source.reduce((sum, v, i) => sum + Math.abs(v - output[i]), 0) / source.length;
  return {source, output, details, error};
}
