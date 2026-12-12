/** The order and integer units of these controls are part of the public URL format. */
export const experimentIds = [
  'pinhole', 'plates', 'eclipse', 'inheritance', 'timbre', 'solar', 'projection', 'errors'
] as const;
export type ExperimentId = typeof experimentIds[number];

export function isExperimentId(value: unknown): value is ExperimentId {
  return experimentIds.some(id => id === value);
}

/** Each tuple gives minimum, maximum and default. */
export const controls: Record<ExperimentId, readonly (readonly [number, number, number])[]> = {
  pinhole: [[5, 100, 30], [0, 2, 1]], // Diameter in hundredths of a mm, subject
  plates: [[0, 2, 0], [0, 100, 55]], // Motion type, relative displacement
  eclipse: [[-60, 60, 13]], // Moon offset in diagram units
  inheritance: [[0, 2, 1], [0, 2, 1]], // Index of each parent's pair of alleles
  timbre: [[0, 100, 40], [0, 100, 20], [0, 100, 10]], // Harmonics 2–4 in %
  solar: [[0, 90, 20], [0, 90, 30]], // Panel tilt and Sun elevation in degrees
  projection: [[0, 2, 0], [20, 70, 60]], // Projection, latitude in degrees north
  errors: [[0, 127, 32]] // One bit per transmission error, position one is the low bit
};

export function normalizeSettings(id: ExperimentId, raw: readonly number[] = []): number[] {
  return controls[id].map(([min, max, initial], i) =>
    Number.isInteger(raw[i]) && raw[i] >= min && raw[i] <= max ? raw[i] : initial
  );
}

// A distant subject, a 50 mm camera depth, and 550 nm light. Combine geometric
// diameter and diffraction spot in quadrature for an illustrative blur estimate.
export function pinholeModel(diameter: number) {
  const mm = diameter / 100;
  return { mm, light: (mm / 0.3) ** 2, blur: Math.hypot(mm, 2.44 * 0.00055 * 50 / mm) };
}

// Diagram distances from the marked observer are 300 to the Sun and 100 to
// the Moon. Project the Sun's disk onto the plane of the Moon for comparison.
export const sunRadius = 42, moonRadius = 18;
export function eclipseAtObserver(offset: number) {
  const projected = sunRadius / 3;
  if (Math.abs(offset) <= moonRadius - projected) return 'total';
  if (Math.abs(offset) < moonRadius + projected) return 'partial';
  return 'none';
}

export const alleles = ['YY', 'Yy', 'yy'];
export function peaCross(a: number, b: number) {
  return [...alleles[a]].flatMap(row =>
    [...alleles[b]].map(column => [row, column].sort().join(''))
  );
}

/** Use the same phase and relative amplitudes for the scope and speaker. */
export function waveAt(cycles: number, harmonics: number[]) {
  const phase = cycles * Math.PI * 2;
  return harmonics.reduce((wave, percent, i) =>
    wave + percent * Math.sin(phase * (i + 2)) / 100, Math.sin(phase));
}

const radians = (degrees: number) => degrees * Math.PI / 180;
export function panelModel(tilt: number, elevation: number) {
  const incidence = Math.abs(90 - tilt - elevation);
  const fraction = incidence === 90 ? 0 : Math.cos(radians(incidence));
  return { incidence, fraction, watts: 200 * fraction };
}

// Cylindrical projections on a unit sphere. Horizontal and vertical are the
// scale factors for an infinitesimal ground circle relative to the equator.
export function projectedCircle(projection: number, latitude: number) {
  const angle = radians(latitude);
  const cosine = Math.cos(angle);
  const horizontal = 1 / cosine;
  const vertical = [horizontal, 1, cosine][projection];
  const y = [Math.asinh(Math.tan(angle)), angle, Math.sin(angle)][projection];
  return { y, horizontal, vertical, area: horizontal * vertical };
}

/** Even-parity Hamming(7,4). Data 1011 occupy positions 3, 5, 6, 7. */
export const sentBits = [0, 1, 1, 0, 0, 1, 1];
export const checkBits = [1, 2, 4];
export function decodeTransmission(mask: number) {
  const received = sentBits.map((bit, i) => bit ^ ((mask >> i) & 1));
  const syndrome = received.reduce((sum, bit, i) => bit ? sum ^ (i + 1) : sum, 0);
  const corrected = received.map((bit, i) => i + 1 === syndrome ? 1 - bit : bit);
  const errors = received.filter((bit, i) => bit !== sentBits[i]).length;
  const decoded = corrected.filter((_, i) => !checkBits.includes(i + 1)).join('');
  return { received, syndrome, corrected, errors, decoded };
}
