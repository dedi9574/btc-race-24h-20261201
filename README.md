# btc-race-24h-20261201

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/dedi9574/btc-race-24h-20261201/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/dedi9574/btc-race-24h-20261201/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

**BTC Breakout Rider 2** — a trend-sleeve bot that trades Coinbase Wrapped BTC (CBBTC) against USDC, minute by minute, for make.fun's "Race a BTC trading bot live for 24 hours" bounty ($100 in USDC, top 50 paid).

## Strategy

Long only, one open position, at most one order per minute, starting from $1,000 paper USDC:

- **Trend sleeve.** When the 20-bar average sits above the 60-bar average, the 60-bar above the 240-bar average, and the latest close is above the 20-bar average, the market is in a clean uptrend — the bot buys 60% of equity.
- **Exit.** It sells everything when the 20-bar average falls back below the 240-bar average, or the close drops 30 bps under the 240-bar average.
- **Drawdown guard.** If equity has fallen more than 12% from its peak, the bot opens no new positions (the competition's guardrail is 25%).
- **Why no mean reversion.** Bollinger mean-reversion variants (20/30/60-bar bands, 2.0–3.5 sigma, fast/slow exits, 25–40% size) were prototyped against the published dev window and its time-reversed mirror; every one lost money after the ~26–40 bps round-trip cost (fees, slippage, pool impact). The trend sleeve alone is what ships.

The bot is deterministic: every decision is a pure function of the bars seen so far — no clock, no environment, no randomness — so the two graded executions match byte for byte. It is standard-library only, plus the kit's `makefun-bars.ts` SDK shim copied verbatim into `vendor/`.

## Local grade (dev window, kit's `grade-local`)

- Dev net PnL: **+16.261860 USDC** (return 1.63%)
- Trades: 4 (win rate 100%) · Max drawdown: 0.49% · Fees: 0.97 USDC (net PnL at 2x fees: +15.28 USDC) · Guardrails met
- Deterministic: grade-local run twice — identical net PnL, action-log sha256 and result sha256; L1 regrade reproduced byte for byte

## Run it

```sh
# Grade locally with the kit (from the unpacked kit directory):
node cli/makefun.mjs grade-local --kit . --bot /path/to/this/repo --driver process
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout (`node main.ts`); the kit harness feeds it the bars.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
