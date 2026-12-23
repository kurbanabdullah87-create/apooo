import { describe, expect, it } from 'vitest';
import { recordSectionUsage } from './section-usage';

describe('section usage privacy', () => {
  it('keeps only section names and durations, discarding record IDs and query data', () => {
    expect(recordSectionUsage({ '/cari/private-id': 50, '/banka': 20 }, '/cari/customer-id?note=secret', 100)).toEqual({ '/banka': 20, '/cari': 100 });
    expect(recordSectionUsage({}, '/unknown/private', 100)).toEqual({ '/other': 100 });
  });
});
