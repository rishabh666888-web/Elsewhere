export type ParsedCoord = { lat: number; lon: number } | null;

/**
 * Parses coordinates such as "03.170° S, 71.317° W" or "3.17 S 71.317 W" into signed decimals.
 * Returns null if the text is not a coordinate pair.
 */
export function parseCoordinates(input: string): ParsedCoord {
  const m = input
    .trim()
    .match(/^(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NSns])?\s*[,;/ ]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWew])?$/);
  if (!m) return null;
  let lat = parseFloat(m[1]);
  let lon = parseFloat(m[3]);
  if (m[2] && m[2].toUpperCase() === "S") lat = -Math.abs(lat);
  if (m[4] && m[4].toUpperCase() === "W") lon = -Math.abs(lon);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

export function sameCoordinates(a: ParsedCoord, b: ParsedCoord, eps = 0.0006): boolean {
  if (!a || !b) return false;
  return Math.abs(a.lat - b.lat) < eps && Math.abs(a.lon - b.lon) < eps;
}
