const sections = new Set(['panel','isler','cari','yevmiye','ekipman','doviz','banka','randevu','rapor','ayarlar','premium','giderler','alim','borc','puantaj','hava','hesaplayici','muzik','yapay-zeka']);

export function recordSectionUsage(previous: Record<string, number>, pathname: string, elapsed: number): Record<string, number> {
  const segment = pathname.split(/[/?#]/).filter(Boolean)[0] ?? 'panel';
  const key = sections.has(segment) ? `/${segment}` : '/other';
  const clean: Record<string, number> = {};
  for (const [name, value] of Object.entries(previous)) {
    if ((name === '/other' || (name.startsWith('/') && sections.has(name.slice(1)))) && Number.isFinite(value) && value > 0) clean[name] = value;
  }
  clean[key] = (clean[key] ?? 0) + Math.max(0, Math.min(4 * 60 * 60_000, Number.isFinite(elapsed) ? elapsed : 0));
  return clean;
}
