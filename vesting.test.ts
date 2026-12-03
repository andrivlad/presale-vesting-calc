import test from "node:test";
import assert from "node:assert/strict";
import {
  DealParams,
  buildSchedule,
  priceFromFdv,
  scenarios,
  totalTokens,
  unlockedFraction,
} from "./vesting";

const deal: DealParams = {
  investment: 500,
  price: 0.05,
  tgePercent: 10,
  cliffMonths: 3,
  vestMonths: 12,
};

test("tokens = investment / price", () => {
  assert.equal(totalTokens(deal), 10000);
});

test("only the TGE share is unlocked until the cliff ends", () => {
  assert.equal(unlockedFraction(deal, 0), 0.1);
  assert.equal(unlockedFraction(deal, 3), 0.1);
});

test("linear vesting after the cliff", () => {
  // 6 months after TGE = 3 months into a 12 month vest -> 10% + 90% * 3/12
  assert.ok(Math.abs(unlockedFraction(deal, 6) - 0.325) < 1e-12);
  assert.equal(unlockedFraction(deal, 15), 1);
  assert.equal(unlockedFraction(deal, 40), 1);
});

test("zero vest months unlocks everything at the cliff", () => {
  const instant = { ...deal, vestMonths: 0 };
  assert.equal(unlockedFraction(instant, 3), 0.1);
  assert.equal(unlockedFraction(instant, 4), 1);
});

test("100% at TGE means no vesting", () => {
  assert.equal(unlockedFraction({ ...deal, tgePercent: 100 }, 0), 1);
});

test("schedule runs from TGE to full unlock and adds up", () => {
  const rows = buildSchedule(deal);
  assert.equal(rows[0].month, 0);
  assert.equal(rows[rows.length - 1].month, 15);
  assert.equal(rows[rows.length - 1].lockedTokens, 0);
  for (const row of rows) {
    assert.ok(Math.abs(row.unlockedTokens + row.lockedTokens - 10000) < 1e-9);
  }
});

test("scenarios compute value, profit and ROI", () => {
  const two = scenarios(deal, [2])[0];
  assert.equal(two.value, 1000);
  assert.equal(two.profit, 500);
  assert.equal(two.roiPercent, 100);
  const half = scenarios(deal, [0.5])[0];
  assert.equal(half.roiPercent, -50);
});

test("price from FDV", () => {
  assert.equal(priceFromFdv(20_000_000, 1_000_000_000), 0.02);
});

test("rejects invalid input", () => {
  assert.throws(() => totalTokens({ ...deal, investment: 0 }), /investment/);
  assert.throws(() => totalTokens({ ...deal, price: -1 }), /price/);
  assert.throws(() => totalTokens({ ...deal, tgePercent: 120 }), /tgePercent/);
  assert.throws(() => totalTokens({ ...deal, cliffMonths: -1 }), /cliffMonths/);
  assert.throws(() => priceFromFdv(0, 100), /fdv/);
  assert.throws(() => priceFromFdv(100, 0), /supply/);
});
