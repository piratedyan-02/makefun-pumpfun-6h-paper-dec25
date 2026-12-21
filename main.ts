import { runBot } from "./vendor/makefun-bot.ts";
import type { Batch, BotState, OrderInput } from "./vendor/makefun-bot.ts";

// Mean-reversion paper bot for the pumpfun-replay/v2 harness (10 SOL paper),
// Dec-16 retune of our Dec-14 entry: main dips are deeper (46-70% off the
// recent high vs 42-68%), probes start shallower-but-not-too-shallow
// (25-46% vs 22-42%) at a slightly larger 0.02 SOL, main size is a touch
// smaller (0.16 SOL), exits are tighter (+6% / -4.5% / 600 slots vs
// +7% / -5% / 700), cooldown is longer (500 slots), and curves need
// 3.5 SOL real reserves (vs 3). Deterministic: no clock, no randomness,
// no I/O; every decision is a pure function of the batches sent.

const SOL = 1_000_000_000n;
const MAIN_SIZE = 160_000_000n; // 0.16 SOL
const PROBE_SIZE = 20_000_000n; // 0.02 SOL
const MAX_MAIN = 10;
const MAX_PROBE = 36;
const MAX_NEW_PER_BATCH = 2;
const HIGH_LOOKBACK_SLOTS = 3000;
const COOLDOWN_SLOTS = 500;
const TAKE_PROFIT = 0.06;
const STOP_LOSS = -0.045;
const MAX_HOLD_SLOTS = 600;
const MIN_REAL_SOL = 7n * SOL / 2n; // 3.5 SOL

interface Track {
  high: number;
  highSlot: number;
  price: number;
  buys: boolean[];
  entrySlot: number | null;
  probe: boolean;
  cooldownUntil: number;
}

const tracks = new Map<string, Track>();

function track(mint: string): Track {
  let t = tracks.get(mint);
  if (!t) {
    t = { high: 0, highSlot: -1, price: 0, buys: [], entrySlot: null, probe: false, cooldownUntil: -1 };
    tracks.set(mint, t);
  }
  return t;
}

function onBatch(state: BotState, batch: Batch): OrderInput[] {
  for (const ev of batch.events) {
    if (ev.event !== "TradeEvent") continue;
    const vt = Number(BigInt(ev.virtual_token_reserves));
    const vq = Number(BigInt(ev.virtual_quote_reserves));
    if (!(vt > 0) || !(vq > 0)) continue;
    const t = track(ev.mint);
    t.price = vq / vt;
    if (batch.slot - t.highSlot > HIGH_LOOKBACK_SLOTS || t.price > t.high) {
      t.high = t.price;
      t.highSlot = batch.slot;
    }
    t.buys.push(ev.is_buy);
    if (t.buys.length > 8) t.buys.shift();
  }

  const orders: OrderInput[] = [];
  const maxOrders = state.hello.caps.max_orders_per_batch;
  const pendingMints = new Set<string>();
  for (const p of state.pending.values()) pendingMints.add(p.order.mint);

  for (const [mint, holding] of state.positions) {
    const t = track(mint);
    if (t.entrySlot === null) t.entrySlot = batch.slot;
    if (pendingMints.has(mint) || !(t.price > 0)) continue;
    const avgCost = Number(holding.cost_lamports) / Number(holding.token_amount);
    if (!(avgCost > 0)) continue;
    const pnl = t.price / avgCost - 1;
    const held = batch.slot - t.entrySlot;
    if (orders.length >= maxOrders) break;
    if (pnl >= TAKE_PROFIT || pnl <= STOP_LOSS || held > MAX_HOLD_SLOTS) {
      orders.push({ side: "sell", mint, token_amount: holding.token_amount, max_slippage_bps: 3000 });
      t.entrySlot = null;
      t.cooldownUntil = batch.slot + COOLDOWN_SLOTS;
    }
  }

  let mainOpen = 0;
  let probeOpen = 0;
  for (const mint of state.positions.keys()) {
    if (track(mint).probe) probeOpen++; else mainOpen++;
  }
  const candidates: { mint: string; dip: number; probe: boolean }[] = [];
  for (const [mint, curve] of state.curves) {
    if (curve.complete || state.positions.has(mint) || pendingMints.has(mint)) continue;
    const t = tracks.get(mint);
    if (!t || !(t.high > 0) || !(t.price > 0)) continue;
    if (batch.slot < t.cooldownUntil) continue;
    if (curve.real_quote_reserves < MIN_REAL_SOL) continue;
    const dip = 1 - t.price / t.high;
    const recent = t.buys.slice(-6);
    const buyCount = recent.filter(Boolean).length;
    if (recent.length < 4 || buyCount < 3 || !recent[recent.length - 1]) continue;
    if (dip >= 0.46 && dip <= 0.70) candidates.push({ mint, dip, probe: false });
    else if (dip >= 0.25 && dip < 0.46) candidates.push({ mint, dip, probe: true });
  }
  candidates.sort((a, b) => b.dip - a.dip || (a.mint < b.mint ? -1 : 1));

  let added = 0;
  for (const cand of candidates) {
    if (added >= MAX_NEW_PER_BATCH || orders.length >= maxOrders) break;
    if (cand.probe && probeOpen >= MAX_PROBE) continue;
    if (!cand.probe && mainOpen >= MAX_MAIN) continue;
    if (state.freeCashLamports() < SOL) break;
    const want = cand.probe ? PROBE_SIZE : MAIN_SIZE;
    const cap = (state.maxBuyLamports(cand.mint) * 95n) / 100n;
    const size = want < cap ? want : cap;
    if (size < 10_000_000n) continue;
    orders.push({ side: "buy", mint: cand.mint, quote_lamports: size, max_slippage_bps: 500 });
    const t = track(cand.mint);
    t.entrySlot = batch.slot;
    t.probe = cand.probe;
    if (cand.probe) probeOpen++; else mainOpen++;
    added++;
  }
  return orders;
}

await runBot({ onBatch });
