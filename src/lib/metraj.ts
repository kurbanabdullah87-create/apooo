export type Trade = "boya" | "seramik" | "siva" | "parke" | "elektrik" | "tesisat";
export type Room = {
  id: string; name: string; width: number; length: number; height: number;
  openings: { width: number; height: number; count: number }[];
  points: number; cablePerPoint: number; pipe: number;
};
export type TradeOptions = {
  coats: number; coverage: number; tileWidth: number; tileHeight: number;
  grout: number; waste: number; surface: "wall" | "floor" | "both"; plasterKg: number;
};
export type Material = { name: string; unit: string; quantity: number };
export const defaultOptions: TradeOptions = {
  coats: 2, coverage: 10, tileWidth: 30, tileHeight: 60, grout: 3,
  waste: 10, surface: "wall", plasterKg: 10,
};
const nonnegative = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
export const roundQuantity = (n: number) => Math.round(nonnegative(n) * 100) / 100;
export function roomMetrics(room: Room) {
  const w = nonnegative(room.width), l = nonnegative(room.length), h = nonnegative(room.height);
  const perimeter = 2 * (w + l), floor = w * l, grossWall = perimeter * h;
  const openings = room.openings.reduce((sum, o) => sum + nonnegative(o.width) * nonnegative(o.height) * nonnegative(o.count), 0);
  return { floor, perimeter, volume: floor * h, wall: Math.max(0, grossWall - openings), openingsExceedWall: openings > grossWall };
}
export function calculateMetraj(rooms: Room[], trade: Trade, options: TradeOptions) {
  const totals = rooms.reduce((a, room) => {
    const m = roomMetrics(room);
    return { floor: a.floor + m.floor, wall: a.wall + m.wall, volume: a.volume + m.volume, perimeter: a.perimeter + m.perimeter };
  }, { floor: 0, wall: 0, volume: 0, perimeter: 0 });
  const area = options.surface === "both" ? totals.wall + totals.floor : options.surface === "floor" ? totals.floor : totals.wall;
  const factor = 1 + Math.min(100, nonnegative(options.waste)) / 100;
  const line = (name: string, unit: string, quantity: number): Material => ({ name, unit, quantity: roundQuantity(quantity) });
  let materials: Material[] = [];
  if (trade === "boya" && options.coverage > 0)
    materials = [line("Boya", "L", area * nonnegative(options.coats) / options.coverage * factor)];
  if (trade === "seramik" && options.tileWidth > 0 && options.tileHeight > 0) {
    const grout = nonnegative(options.grout) / 1000;
    const tileArea = (options.tileWidth / 100 + grout) * (options.tileHeight / 100 + grout);
    materials = [line("Seramik", "adet", Math.ceil(area * factor / tileArea))];
  }
  if (trade === "siva") materials = [line("Sıva malzemesi", "kg", area * nonnegative(options.plasterKg) * factor)];
  if (trade === "parke") materials = [line("Parke", "m²", totals.floor * factor), line("Süpürgelik", "m", totals.perimeter * factor)];
  if (trade === "elektrik") {
    const points = rooms.reduce((s, r) => s + nonnegative(r.points), 0);
    const cable = rooms.reduce((s, r) => s + nonnegative(r.points) * nonnegative(r.cablePerPoint), 0);
    materials = [line("Elektrik noktası", "adet", points), line("Kablo", "m", cable * factor)];
  }
  if (trade === "tesisat") materials = [line("Boru", "m", rooms.reduce((s, r) => s + nonnegative(r.pipe), 0) * factor)];
  return { totals, materials };
}
export function newRoom(name = "Oda"): Room {
  return { id: crypto.randomUUID(), name, width: 0, length: 0, height: 2.7, openings: [], points: 0, cablePerPoint: 0, pipe: 0 };
}
