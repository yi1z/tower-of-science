// A homogeneous saturated column, with illustrative conductivities in metres per day.
export function groundwaterModel(soil: number, gradientPercent: number) {
  const conductivity = [0.001, 1, 100][soil];
  const litresPerDay = 1000 * conductivity * (gradientPercent / 100); // One square metre of cross-section
  return {conductivity, litresPerDay};
}

export function buoyancyModel(density: number, fluid: number) {
  const fluidDensity = fluid === 0 ? 1000 : 1025; // kg/m³
  const fraction = Math.min(1, density / fluidDensity);
  const state = density > fluidDensity ? 'sinks' : density < fluidDensity ? 'floats' : 'suspended';
  return {fluidDensity, fraction, state} as const;
}

// Stefan–Boltzmann law in solar units, using the IAU nominal solar effective temperature.
export function stellarModel(hundredsK: number, logTenths: number) {
  const temperature = 100 * hundredsK;
  const luminosity = 10 ** (logTenths / 10);
  const radius = Math.sqrt(luminosity) * (5772 / temperature) ** 2;
  return {temperature, luminosity, radius};
}

export function transitModel(radiusPercent: number, phase: number) {
  // A constant-speed central crossing of a uniformly bright disk of radius one.
  const x = 3 * (phase - 50) / 100;
  const d = Math.abs(x);
  const r = radiusPercent / 100;
  const depth = r * r;
  if (d >= 1 + r) return {x, depth, blocked: 0};
  if (d <= 1 - r) return {x, depth, blocked: depth};

  // At ingress and egress the two disks share a chord a stellar radii from the
  // star's centre. The obscured area is the sum of the two circular segments.
  const a = (1 - depth + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, 1 - a * a));
  const area = Math.atan2(h, a) + depth * Math.atan2(h, d - a) - d * h;
  return {x, depth, blocked: Math.max(0, Math.min(depth, area / Math.PI))};
}
