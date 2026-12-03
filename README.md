# presale-vesting-calc

A small TypeScript command-line tool for evaluating token presale deals.
Enter what you invested, the entry price (or FDV and supply), and the vesting
terms, and it prints the unlock schedule and what the allocation would be worth
at different price multiples.

Requires Node.js 18.3 or newer.

## Setup

```bash
npm install
npm run build
```

## Usage

```bash
# by price
node dist/cli.js --invest 500 --price 0.05 --tge 10 --cliff 3 --vest 12

# by FDV and supply
node dist/cli.js --invest 500 --fdv 20000000 --supply 1000000000 --tge 10 --cliff 3 --vest 12
```

| Option | Meaning | Default |
|---|---|---|
| `--invest` | Amount invested in USD | required |
| `--price` | Entry price per token in USD | required unless `--fdv` + `--supply` |
| `--fdv` / `--supply` | Fully diluted valuation and total supply (price = fdv / supply) | |
| `--tge` | Percent unlocked at TGE | 0 |
| `--cliff` | Months after TGE with no unlocks | 0 |
| `--vest` | Months of linear vesting after the cliff | 0 |

## Vesting model

1. `tge%` of the allocation unlocks at TGE.
2. Nothing else unlocks during the cliff.
3. After the cliff, the remainder unlocks linearly month by month over the vesting period.

Unlocked fraction at month `m`: `tge + (1 - tge) * clamp((m - cliff) / vest, 0, 1)`.

Real projects sometimes use different schedules (quarterly unlocks, per-day vesting,
custom tranches), so check the actual terms of your deal.

## Tests

```bash
npm test
```

## Disclaimer

Educational tool, not financial advice. The scenarios only multiply the entry
price and do not predict anything.
