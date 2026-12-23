export type RoutePoint = { id: string; lat: number; lng: number };
const radians = (degrees: number) => degrees * Math.PI / 180;
export function validPoint(p: RoutePoint) {
  return Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
}
export function haversineKm(a: RoutePoint, b: RoutePoint) {
  if (!validPoint(a) || !validPoint(b)) throw new RangeError("Geçersiz koordinat");
  const dLat = radians(b.lat - a.lat), dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
export function routeDistance(start: RoutePoint, stops: RoutePoint[]) {
  return stops.reduce((km, point, index) => km + haversineKm(index ? stops[index - 1]! : start, point), 0);
}
export function optimizeRoute(start: RoutePoint, stops: RoutePoint[]) {
  if (!validPoint(start) || stops.some(p => !validPoint(p))) throw new RangeError("Geçersiz koordinat");
  const remaining = [...stops], ordered: RoutePoint[] = [];
  let current = start;
  while (remaining.length) {
    let nearest = 0, distance = Infinity;
    remaining.forEach((p, i) => { const d = haversineKm(current, p); if (d < distance) { distance = d; nearest = i; } });
    current = remaining.splice(nearest, 1)[0]!; ordered.push(current);
  }
  // Open route, fixed starting point. Bound the number of improvement passes.
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let i = 0; i < ordered.length - 1; i++) for (let j = i + 1; j < ordered.length; j++) {
      const before = i ? ordered[i - 1]! : start, after = ordered[j + 1];
      const old = haversineKm(before, ordered[i]!) + (after ? haversineKm(ordered[j]!, after) : 0);
      const next = haversineKm(before, ordered[j]!) + (after ? haversineKm(ordered[i]!, after) : 0);
      if (next + 1e-9 < old) { ordered.splice(i, j - i + 1, ...ordered.slice(i, j + 1).reverse()); changed = true; }
    }
    if (!changed) break;
  }
  return ordered;
}
export function routeEstimate(km: number, speed: number, litersPer100: number, price: number) {
  const safe = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
  return { minutes: safe(speed) ? safe(km) / safe(speed) * 60 : 0, fuelCost: safe(km) / 100 * safe(litersPer100) * safe(price) };
}
