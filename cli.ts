#!/usr/bin/env node
import { parseArgs } from "node:util";
import {
  DealParams,
  buildSchedule,
  priceFromFdv,
  scenarios,
  totalTokens,
  validate,
} from "./vesting";

const USAGE = `Usage:
  node dist/cli.js --invest 500 --price 0.05 --tge 10 --cliff 3 --vest 12
  node dist/cli.js --invest 500 --fdv 20000000 --supply 1000000000 --tge 10 --cliff 3 --vest 12

Options:
  --invest   amount invested in USD (required)
  --price    entry price per token in USD
  --fdv      fully diluted valuation in USD (use with --supply instead of --price)
  --supply   total token supply (use with --fdv)
  --tge      percent unlocked at TGE (default 0)
  --cliff    cliff in months after TGE (default 0)
  --vest     linear vesting months after the cliff (default 0)`;

function fmt(n: number, digits = 2): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function usd(n: number, digits = 2): string {
  return (n < 0 ? "-$" : "$") + fmt(Math.abs(n), digits);
}

function main(argv: string[]): number {
  let values: Record<string, string | boolean | undefined>;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        invest: { type: "string" },
        price: { type: "string" },
        fdv: { type: "string" },
        supply: { type: "string" },
        tge: { type: "string", default: "0" },
        cliff: { type: "string", default: "0" },
        vest: { type: "string", default: "0" },
        help: { type: "boolean", short: "h" },
      },
    }));
  } catch (err) {
    console.error(`Error: ${(err as Error).message.split("\n")[0]}`);
    return 1;
  }

  if (values.help || !values.invest) {
    console.log(USAGE);
    return 0;
  }

  try {
    const hasFdv = values.fdv !== undefined && values.supply !== undefined;
    if (values.price === undefined && !hasFdv) {
      throw new Error("provide --price, or both --fdv and --supply");
    }
    const price =
      values.price !== undefined
        ? Number(values.price)
        : priceFromFdv(Number(values.fdv), Number(values.supply));

    const deal: DealParams = {
      investment: Number(values.invest),
      price,
      tgePercent: Number(values.tge),
      cliffMonths: Number(values.cliff),
      vestMonths: Number(values.vest),
    };

    validate(deal); // fail before printing anything

    console.log(`Invested:      ${usd(deal.investment)}`);
    console.log(`Entry price:   ${usd(deal.price, 8)}`);
    console.log(`Tokens:        ${fmt(totalTokens(deal), 4)}`);
    console.log("\nUnlock schedule:");
    console.log("  month   unlocked %   unlocked tokens   locked tokens");
    for (const row of buildSchedule(deal)) {
      console.log(
        `  ${String(row.month).padStart(5)}` +
          `${fmt(row.unlockedPercent).padStart(13)}` +
          `${fmt(row.unlockedTokens, 2).padStart(18)}` +
          `${fmt(row.lockedTokens, 2).padStart(16)}`
      );
    }
    console.log("\nValue of the full allocation at price multiples:");
    console.log("  multiple   token price        value        profit      ROI %");
    for (const s of scenarios(deal)) {
      console.log(
        `  ${(s.multiple + "x").padStart(8)}` +
          `${usd(s.tokenPrice, 6).padStart(13)}` +
          `${usd(s.value).padStart(13)}` +
          `${usd(s.profit).padStart(13)}` +
          `${fmt(s.roiPercent).padStart(11)}`
      );
    }
    return 0;
  } catch (err) {
    console.error(`Error: ${(err as Error).message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
