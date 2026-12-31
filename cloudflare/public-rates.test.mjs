import test from "node:test";
import assert from "node:assert/strict";
import { handlePublicRates } from "./public-rates.mjs";

const now = Date.parse("2026-12-23T12:00:00Z");
const request = () => new Request("https://example.com/__rates");
const rows = ["TRY", "EUR", "GBP", "CHF"].map((quote, i) => ({
  base: "USD", quote, date: "2026-12-23", rate: [40, .94, .8, .87][i],
}));
const fetchRates = async () => Response.json(rows);

test("fetches, validates and persists public snapshots", async () => {
  let saved;
  const store = { read: async () => null, write: async (value) => { saved = value; } };
  const result = await handlePublicRates(request(), {}, null, { now: () => now, fetch: fetchRates, store });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).rates.TRY, 40);
  assert.equal(saved.base, "USD");
});

test("uses fresh stored data and labels fallback data as stale", async () => {
  const first = await handlePublicRates(request(), {}, null, { now: () => now, fetch: fetchRates });
  const snapshot = await first.json();
  const store = { read: async () => snapshot, write: async () => {} };
  const fail = async () => { throw new Error("offline"); };
  const fresh = await handlePublicRates(request(), {}, null, { now: () => now + 1000, fetch: fail, store });
  assert.equal((await fresh.json()).isStale, false);
  const stale = await handlePublicRates(request(), {}, null, { now: () => now + 3600000, fetch: fail, store });
  assert.equal((await stale.json()).isStale, true);
});

test("rejects invalid data and arbitrary query strings", async () => {
  const invalid = await handlePublicRates(request(), {}, null, { now: () => now, fetch: async () => Response.json([]) });
  assert.equal(invalid.status, 503);
  const query = await handlePublicRates(new Request("https://example.com/__rates?base=EUR"));
  assert.equal(query.status, 404);
});
