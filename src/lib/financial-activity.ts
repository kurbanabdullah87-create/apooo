import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCustomers, useExpenses, useTransactions } from '@/lib/data';
import { payrollEntryAmount, useRecords } from '@/lib/work';
import type { FinanceMovementForBank } from '@/lib/bank';
import { z } from 'zod';

type Debt = { id: string; direction: 'receivable' | 'payable'; name: string; description: string; total_amount: number; acquired_on: string };
type DebtPayment = { id: string; debt_id: string; amount: number; paid_on: string; note: string };
export type FinancialRow = {
  id: string; sourceId: string; date: string; label: string; detail: string; amount: number;
  currency: string; state: 'cash' | 'accrual' | 'planned'; direction?: 'incoming' | 'outgoing';
  bankKind?: 'customer_payment' | 'expense' | 'debt_payment' | 'payroll_advance' | 'payroll_payment' | 'card_payment';
};
const cardPlan = z.object({ purchase_date: z.string().optional(), down_payment: z.coerce.number().optional(), payments: z.array(z.object({ id: z.string(), amount: z.coerce.number(), paid_on: z.string() })).optional() }).passthrough();

/** The device vault is denominated in TRY; never combine other currencies with it. */
export function bankCashEntries(rows: FinancialRow[]): FinanceMovementForBank[] {
  return rows.flatMap((row) => row.state === 'cash' && row.currency === 'TRY' && row.bankKind && row.direction
    ? [{ id: row.sourceId, kind: row.bankKind, direction: row.direction, counterparty: row.detail || row.label, amount: row.amount, date: row.date.slice(0, 10) }]
    : []);
}

/** Only settled movements affect cash; debts, wages and offers remain visible without inflating it. */
export function useFinancialActivity() {
  const transactions = useTransactions();
  const expenses = useExpenses();
  const customers = useCustomers();
  const payroll = useRecords('payroll');
  const advances = useRecords('advance');
  const payments = useRecords('payment');
  const jobs = useRecords('job');
  const offers = useRecords('offer');
  const debts = useQuery({ queryKey: ['debt-records'], queryFn: async ({ signal }) => {
    const { data, error } = await supabase.from('debt_records').select('id,direction,name,description,total_amount,acquired_on').abortSignal(signal);
    if (error) throw error;
    return (data ?? []) as Debt[];
  }});
  const debtPayments = useQuery({ queryKey: ['debt-payments'], queryFn: async ({ signal }) => {
    const { data, error } = await supabase.from('debt_payments').select('id,debt_id,amount,paid_on,note').abortSignal(signal);
    if (error) throw error;
    return (data ?? []) as DebtPayment[];
  }});
  const cards = useQuery({ queryKey: ['credit-card-records'], queryFn: async ({ signal }) => {
    const { data, error } = await supabase.from('credit_card_records').select('*').order('created_at', { ascending: false }).abortSignal(signal);
    if (error) throw error;
    return data ?? [];
  }});
  const rows = useMemo(() => {
    const result: FinancialRow[] = [];
    const names = new Map((customers.data ?? []).map((c) => [c.id, c.name]));
    const debtMap = new Map((debts.data ?? []).map((d) => [d.id, d]));
    const currency = (value: unknown) => typeof value === 'string' && /^[A-Z]{3}$/.test(value) ? value : 'TRY';
    for (const r of transactions.data ?? []) result.push({ id: `c:${r.id}`, sourceId: r.id, date: r.occurred_on, label: r.kind === 'payment' ? 'Cari tahsilat' : 'Cari borç kaydı', detail: names.get(r.customer_id) ?? r.description ?? 'Cari kayıt', amount: Number(r.amount), currency: 'TRY', state: r.kind === 'payment' ? 'cash' : 'accrual', ...(r.kind === 'payment' ? { direction: 'incoming' as const, bankKind: 'customer_payment' as const } : {}) });
    for (const r of expenses.data ?? []) result.push({ id: `e:${r.id}`, sourceId: r.id, date: r.occurred_on, label: 'Gider', detail: r.description || r.category, amount: Number(r.amount), currency: 'TRY', state: 'cash', direction: 'outgoing', bankKind: 'expense' });
    for (const r of debts.data ?? []) result.push({ id: `d:${r.id}`, sourceId: r.id, date: r.acquired_on, label: r.direction === 'receivable' ? 'Alacak kaydı' : 'Borç kaydı', detail: r.name, amount: Number(r.total_amount), currency: 'TRY', state: 'accrual' });
    for (const r of debtPayments.data ?? []) {
      const debt = debtMap.get(r.debt_id);
      if (!debt) continue;
      result.push({ id: `dp:${r.id}`, sourceId: r.id, date: r.paid_on, label: debt.direction === 'receivable' ? 'Alacak tahsilatı' : 'Borç ödemesi', detail: [debt.name, r.note].filter(Boolean).join(' · '), amount: Number(r.amount), currency: 'TRY', state: 'cash', direction: debt.direction === 'receivable' ? 'incoming' : 'outgoing', bankKind: 'debt_payment' });
    }
    for (const r of payroll.data ?? []) result.push({ id: `y:${r.id}`, sourceId: r.id, date: String(r.payload.date ?? r.created_at), label: 'Yevmiye hak edişi', detail: String(r.payload.name ?? r.payload.workplace_name ?? ''), amount: payrollEntryAmount(r.payload), currency: currency(r.payload.currency), state: 'accrual' });
    for (const r of advances.data ?? []) result.push({ id: `a:${r.id}`, sourceId: r.id, date: String(r.payload.date ?? r.created_at), label: 'Personel avansı', detail: String(r.payload.name ?? r.payload.notes ?? ''), amount: Number(r.payload.amount), currency: currency(r.payload.currency), state: 'cash', direction: 'outgoing', bankKind: 'payroll_advance' });
    for (const r of payments.data ?? []) result.push({ id: `p:${r.id}`, sourceId: r.id, date: String(r.payload.date ?? r.created_at), label: 'Personel ödemesi', detail: String(r.payload.name ?? r.payload.notes ?? ''), amount: Number(r.payload.amount), currency: currency(r.payload.currency), state: 'cash', direction: 'outgoing', bankKind: 'payroll_payment' });
    for (const r of jobs.data ?? []) result.push({ id: `j:${r.id}`, sourceId: r.id, date: String(r.payload.date ?? r.created_at), label: 'İş bedeli', detail: String(r.payload.title ?? ''), amount: Number(r.payload.price), currency: currency(r.payload.currency), state: 'planned' });
    for (const r of offers.data ?? []) result.push({ id: `o:${r.id}`, sourceId: r.id, date: String(r.payload.date ?? r.created_at), label: 'Teklif bedeli', detail: String(r.payload.title ?? ''), amount: Number(r.payload.total), currency: currency(r.payload.currency), state: 'planned' });
    for (const r of cards.data ?? []) {
      if (r.record_kind !== 'purchase') continue;
      const parsed = cardPlan.safeParse(r.payload);
      if (!parsed.success) continue;
      const plan = parsed.data;
      if (plan.down_payment && plan.down_payment > 0 && plan.purchase_date) result.push({ id: `cd:${r.id}`, sourceId: `${r.id}:down`, date: plan.purchase_date, label: 'Kart alışverişi peşinatı', detail: r.name, amount: plan.down_payment, currency: 'TRY', state: 'cash', direction: 'outgoing', bankKind: 'card_payment' });
      for (const p of plan.payments ?? []) result.push({ id: `cp:${p.id}`, sourceId: p.id, date: p.paid_on, label: 'Kart taksit ödemesi', detail: r.name, amount: p.amount, currency: 'TRY', state: 'cash', direction: 'outgoing', bankKind: 'card_payment' });
    }
    return result.filter((r) => Number.isFinite(r.amount) && r.amount > 0).sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions.data, expenses.data, customers.data, debts.data, debtPayments.data, payroll.data, advances.data, payments.data, jobs.data, offers.data, cards.data]);
  const queries = [transactions, expenses, customers, debts, debtPayments, payroll, advances, payments, jobs, offers, cards];
  return { rows, ready: [transactions, expenses, debts, debtPayments, advances, payments, cards].some((q) => q.isSuccess), loading: queries.some((q) => q.isLoading), error: queries.some((q) => q.isError), refresh: () => Promise.all(queries.map((q) => q.refetch())) };
}
