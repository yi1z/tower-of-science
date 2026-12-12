// Still air and a stationary listener. Positive velocity points toward the listener.
export const soundSpeed = 343;
export function sirenModel(velocity: number, frequency: number) {
  const wavelength = (soundSpeed - velocity) / frequency;
  return {wavelength, heard: soundSpeed / wavelength};
}

// One period of a 220 Hz tone. A half-sample offset avoids a tie at every zero crossing.
export const samplesPerCycle = 48;
export const sampleRate = 220 * samplesPerCycle;
export function audioModel(bits: number, waveform: number) {
  const levels = 2 ** bits;
  const original = Array.from({length:samplesPerCycle}, (_, i) => {
    const angle = 2 * Math.PI * (i + 0.5) / samplesPerCycle;
    const sine = Math.sin(angle);
    if (waveform === 1) return 2 * Math.asin(sine) / Math.PI;
    if (waveform === 2) return 0.55*sine + 0.3*Math.sin(2*angle) + 0.15*Math.sin(5*angle);
    return sine;
  });
  // Round to the nearest of evenly spaced levels including both endpoints, −1 and +1.
  const step = 2 / (levels - 1);
  const stored = original.map(value => Math.round((value + 1) / step) * step - 1);
  const rms = Math.sqrt(original.reduce((sum, n, i) => sum + (n-stored[i])**2, 0) / samplesPerCycle);
  return {original, stored, levels, rms};
}

// A uniform cardstock strip, with each half tilted by the same angle about a longitudinal fold.
// Each half spans the full rise, so its vertical variance is (rise² + thickness² cos²θ) / 12.
export function paperModel(profile: number, grams: number) {
  const width = 24, thickness = 0.4, span = 60; // mm
  const rise = [0, 0.4, 1.2][profile];
  const cosSquared = 1 - (2 * rise / width) ** 2;
  const inertia = width * thickness * (rise**2 + thickness**2 * cosSquared) / 12;
  const modulus = 2500; // N/mm²
  const force = grams * 9.81 / 1000;
  const sag = force * span**3 / (48 * modulus * inertia); // simply supported, central load
  return {rise, inertia, sag};
}

export function heatingModel(tenths: number) {
  const current = tenths / 10;
  const watts = current ** 2 * 5;
  return {current, watts, joules: watts * 10};
}
