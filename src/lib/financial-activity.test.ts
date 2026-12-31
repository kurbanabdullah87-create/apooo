import { describe, expect, it } from 'vitest';
import { bankCashEntries, type FinancialRow } from './financial-activity';

const row = (overrides: Partial<FinancialRow>): FinancialRow => ({
  id: 'x', sourceId: 'x', date: '2026-12-31', label: 'Kayıt', detail: 'Kişi',
  amount: 100, currency: 'TRY', state: 'cash', direction: 'outgoing', bankKind: 'payroll_payment', ...overrides,
});

describe('kasa aktarımı', () => {
  it('yalnız gerçekleşen TRY hareketlerini aktarır, hak edişi ve planı toplamaz', () => {
    const entries = bankCashEntries([
      row({ sourceId: 'paid' }), row({ sourceId: 'debt', state: 'accrual' }),
      row({ sourceId: 'offer', state: 'planned' }), row({ sourceId: 'eur', currency: 'EUR' }),
    ]);
    expect(entries.map((entry) => entry.id)).toEqual(['paid']);
  });
  it('borç tahsilatının giriş yönünü korur', () => {
    expect(bankCashEntries([row({ sourceId: 'debt-payment', bankKind: 'debt_payment', direction: 'incoming' })]))
      .toMatchObject([{ id: 'debt-payment', kind: 'debt_payment', direction: 'incoming', amount: 100 }]);
  });
});
