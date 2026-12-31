import test from "node:test";
import assert from "node:assert/strict";
import { calculateWage } from "../public/yevmiye-hesaplama.js";

test("calculates wages and deductions", () => {
  assert.deepEqual(calculateWage({ daily: 1500, days: 20, extra: 0, advance: 3000, paid: 5000 }), { gross: 30000, remaining: 22000 });
  assert.deepEqual(calculateWage({ daily: 1000, days: 1.5, extra: 50, advance: 0, paid: 1600 }), { gross: 1550, remaining: -50 });
});
test("rejects invalid values", () => {
  assert.equal(calculateWage({ daily: -1, days: 1, extra: 0, advance: 0, paid: 0 }), null);
  assert.equal(calculateWage({ daily: 1, days: NaN, extra: 0, advance: 0, paid: 0 }), null);
});
