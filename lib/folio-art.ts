/** A stable line drawing when the story has no usable feed image.
 * Coordinates fit a 600 × 240 viewBox. No remote assets or animation loop. */
export function signalArt(url: string): string[] {
  let seed = 0;
  for (const ch of url) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const phase = (seed % 360) * Math.PI / 180;
  const round = Math.round;
  return Array.from({ length: 48 }, (_, i) => {
    const t = i / 47;
    const angle = phase + t * Math.PI;
    const x = round(55 * Math.sin(angle));
    const y = round(86 * Math.cos(angle));
    switch (seed % 3) {
      case 0:
        // Two folded ribbons.
        return `M-20 ${70 + i * 2} C${130 + x} ${-108 + i * 7} ${220 - x} ${310 - i * 4} ${320 + x} ${120 + y} S490 ${160 - y * 2} 620 ${60 + i * 3}`;
      case 1: {
        // Oblique wireframe ring. The control points of each loop follow
        // the ring, producing a different silhouette for each source link.
        const a = t * Math.PI * 2;
        const cx = round(300 + 127 * Math.cos(a));
        const cy = round(120 + 52 * Math.sin(a + phase / 2));
        const r = round(53 + 22 * Math.cos(a * 3 + phase));
        const skew = round(50 * Math.sin(a * 2 + phase));
        return `M${cx} ${cy - r} c${92 + skew} 0 ${92 - skew} ${2 * r} 0 ${2 * r} s${-92 + skew} ${-2 * r} 0 ${-2 * r}Z`;
      }
      default:
        // A contour map of a changing wave.
        return `M-5 ${150 + i} Q80 ${y + 86} 170 ${130 + x} T${317 + x} ${118 - y} T495 ${110 + y} T650 ${10 + i * 4}`;
    }
  });
}
