// BTC Breakout Rider 2 — entry for btc-race-24h-20261201-1800
//
// A trend-sleeve bot for Coinbase Wrapped BTC (CBBTC) vs USDC on 1-minute bars.
// Design (written from scratch, tuned on the kit's published dev window):
//   * Trend sleeve: when the short average sits above the medium average, the
//     medium above the long average, and the latest close is above the short
//     average, the market is in an uptrend — buy 60% of equity.
//   * Exit the sleeve (sell everything) when the short average falls back
//     below the long average, or the close drops 30 bps under the long
//     average. One open position, long only, at most one order per reply.
//   * Drawdown guard: if equity has fallen more than 12% from its peak, do
//     not open new positions. The competition's guardrail is 25%, so this
//     keeps a wide margin while letting a live position run its exit rule.
//   * Bollinger mean-reversion was prototyped and rejected: on the dev
//     window and on its time-reversed mirror, every mean-reversion variant
//     (20/30/60-bar bands, 2.0-3.5 sigma, fast/slow exits, 25-40% size)
//     lost money after the ~26-40 bps round-trip cost, while the trend
//     sleeve alone made +$16.36 on dev with 0.5% max drawdown. The shipped
//     bot is therefore the trend sleeve only; the bands are not used.
//
// Deterministic: no clock, no environment, no randomness — every decision
// is a pure function of the bars seen so far. The same input always gives
// the same orders, so the two graded executions match byte for byte.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// Averages, in bars.
const FAST = 20;
const MID = 60;
const SLOW = 240;
// Fraction of equity (in basis points) spent when the sleeve opens.
const SLEEVE_BPS = 6000;
// Exit when the close falls this far (bps) under the long average.
const EXIT_UNDER_SLOW_BPS = 30;
// Block new entries once equity is this far (bps) under its peak.
const DD_GUARD_BPS = 1200;
// Max slippage allowed from the latest close, in bps. A normal fill costs
// ~2 bps slippage plus ~9 bps of impact at sleeve size on this pool's
// depth, so 100 bps leaves ample room while refusing to chase a gap.
const MAX_SLIPPAGE_BPS = 100;

const closes: number[] = [];
let peakEquity = 0n;

function sma(n: number): number {
  let sum = 0;
  for (let i = closes.length - n; i < closes.length; i++) sum += closes[i];
  return sum / n;
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    if (state.warmingUp) return [];
    const closeRaw = state.close(SYMBOL);
    if (closeRaw === null) return [];
    // price_scale is 5: raw close / 1e5 = USDC per CBBTC.
    const price = Number(closeRaw) / 100000;
    closes.push(price);
    if (closes.length <= SLOW) return [];

    if (state.equity > peakEquity) peakEquity = state.equity;
    const drawdownBps =
      peakEquity > 0n
        ? Number(((peakEquity - state.equity) * 10000n) / peakEquity)
        : 0;
    const guardOn = drawdownBps > DD_GUARD_BPS;

    const fast = sma(FAST);
    const mid = sma(MID);
    const slow = sma(SLOW);
    const held = state.positions.get(SYMBOL);
    const holding = held !== undefined && held.qty > 0n;

    if (holding) {
      const trendBroken = fast < slow;
      const underSlow = price < slow * (1 - EXIT_UNDER_SLOW_BPS / 10000);
      if (trendBroken || underSlow) {
        return [
          {
            side: 'sell',
            symbol: SYMBOL,
            qty: held.qty,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
      return [];
    }

    // Flat: open the sleeve only in a clean uptrend and not under the guard.
    const uptrend = fast > mid && mid > slow && price > fast;
    if (uptrend && !guardOn) {
      const notional = (state.equity * BigInt(SLEEVE_BPS)) / 10000n;
      if (notional < 1000000n) return [];
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: notional,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    return [];
  },
});
