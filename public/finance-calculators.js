const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });

export function calculateAttendance({ full, half, quarter, rate, advance, paid }) {
  if (![full, half, quarter, rate, advance, paid].every((n) => Number.isFinite(n) && n >= 0) ||
      ![full, half, quarter].every(Number.isInteger) || full + half + quarter > 366) return null;
  const days = full + half / 2 + quarter / 4;
  const earned = Math.round(Math.round(rate * 100) * days);
  return { days, earned: earned / 100, remaining: (earned - Math.round(advance * 100) - Math.round(paid * 100)) / 100 };
}

export function calculateOvertime({ hourly, hours, factor }) {
  if (![hourly, hours, factor].every((n) => Number.isFinite(n) && n >= 0) || hours > 8760 || factor > 10) return null;
  return Math.round(Math.round(hourly * 100) * hours * factor) / 100;
}

if (typeof document !== 'undefined') {
  for (const form of document.querySelectorAll('[data-finance-calculator]')) {
    const output = form.querySelector('output');
    if (!(form instanceof HTMLFormElement) || !output) continue;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)]));
      if (form.dataset.financeCalculator === 'puantaj') {
        const result = calculateAttendance(values);
        output.textContent = result ? `${result.days.toLocaleString('tr-TR')} gün · Hak ediş ${money.format(result.earned)} · ${result.remaining < 0 ? 'Fazla ödeme' : 'Kalan'} ${money.format(Math.abs(result.remaining))}` : 'Gün ve tutarları kontrol edin.';
      } else {
        const result = calculateOvertime(values);
        output.textContent = result === null ? 'Değerleri kontrol edin.' : `Mesai tutarı: ${money.format(result)}`;
      }
    });
  }
}
