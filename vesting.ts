/**
 * Presale vesting maths.
 *
 * Model: a share (`tgePercent`) unlocks at TGE, nothing unlocks for `cliffMonths`,
 * then the remainder unlocks linearly, month by month, over `vestMonths`.
 */

export interface DealParams {
  /** Amount invested, in USD. */
  investment: number;
  /** Entry price per token, in USD. */
  price: number;
  /** Percent of tokens unlocked at TGE (0-100). */
  tgePercent: number;
  /** Months after TGE with no further unlocks. */
  cliffMonths: number;
  /** Months of linear vesting after the cliff (0 = everything unlocks at the cliff). */
  vestMonths: number;
}

export interface ScheduleRow {
  month: number;
  unlockedPercent: number;
  unlockedTokens: number;
  lockedTokens: number;
}

export interface Scenario {
  multiple: number;
  tokenPrice: number;
  value: number;
  profit: number;
  roiPercent: number;
}

function assertFinite(name: string, value: number, min: number): void {
  if (!Number.isFinite(value) || value < min) {
    throw new Error(`${name} must be a number >= ${min}`);
  }
}

export function validate(p: DealParams): void {
  assertFinite("investment", p.investment, 0);
  if (p.investment === 0) throw new Error("investment must be greater than 0");
  assertFinite("price", p.price, 0);
  if (p.price === 0) throw new Error("price must be greater than 0");
  assertFinite("tgePercent", p.tgePercent, 0);
  if (p.tgePercent > 100) throw new Error("tgePercent must be between 0 and 100");
  assertFinite("cliffMonths", p.cliffMonths, 0);
  assertFinite("vestMonths", p.vestMonths, 0);
}

/** Price implied by a fully diluted valuation and total supply. */
export function priceFromFdv(fdv: number, totalSupply: number): number {
  if (!Number.isFinite(fdv) || fdv <= 0) throw new Error("fdv must be greater than 0");
  if (!Number.isFinite(totalSupply) || totalSupply <= 0) {
    throw new Error("supply must be greater than 0");
  }
  return fdv / totalSupply;
}

export function totalTokens(p: DealParams): number {
  validate(p);
  return p.investment / p.price;
}

/** Fraction (0-1) of the allocation unlocked `month` months after TGE. */
export function unlockedFraction(p: DealParams, month: number): number {
  validate(p);
  if (month < 0) throw new Error("month must be >= 0");
  const tge = p.tgePercent / 100;
  const afterCliff = month - p.cliffMonths;
  if (afterCliff <= 0) return tge;
  if (p.vestMonths === 0) return 1;
  return tge + (1 - tge) * Math.min(1, afterCliff / p.vestMonths);
}

/** Month-by-month schedule from TGE until the allocation is fully unlocked. */
export function buildSchedule(p: DealParams): ScheduleRow[] {
  const tokens = totalTokens(p);
  const lastMonth = Math.ceil(p.cliffMonths + p.vestMonths);
  const rows: ScheduleRow[] = [];
  for (let month = 0; month <= lastMonth; month++) {
    const fraction = unlockedFraction(p, month);
    rows.push({
      month,
      unlockedPercent: fraction * 100,
      unlockedTokens: tokens * fraction,
      lockedTokens: tokens * (1 - fraction),
    });
  }
  return rows;
}

/** Value of the full allocation at different multiples of the entry price. */
export function scenarios(p: DealParams, multiples: number[] = [0.5, 1, 2, 5, 10]): Scenario[] {
  const tokens = totalTokens(p);
  return multiples.map((multiple) => {
    const tokenPrice = p.price * multiple;
    const value = tokens * tokenPrice;
    return {
      multiple,
      tokenPrice,
      value,
      profit: value - p.investment,
      roiPercent: ((value - p.investment) / p.investment) * 100,
    };
  });
}
