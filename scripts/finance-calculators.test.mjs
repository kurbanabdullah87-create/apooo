import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAttendance, calculateOvertime } from '../public/finance-calculators.js';

test('puantaj gün karşılığını ve ödemeleri ayırır', () => {
  assert.deepEqual(calculateAttendance({ full: 18, half: 2, quarter: 0, rate: 1500, advance: 3000, paid: 0 }),
    { days: 19, earned: 28500, remaining: 25500 });
  assert.equal(calculateAttendance({ full: -1, half: 0, quarter: 0, rate: 1, advance: 0, paid: 0 }), null);
});
test('mesai katsayısını ve geçersiz değerleri kontrol eder', () => {
  assert.equal(calculateOvertime({ hourly: 200, hours: 8, factor: 1.5 }), 2400);
  assert.equal(calculateOvertime({ hourly: 200, hours: 8, factor: -1 }), null);
});
