[![make.fun](https://make.fun/badge/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899.svg)](https://make.fun/bounty/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899)
[![Rank](https://make.fun/badge/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899/piratedyan-02/makefun-pumpfun-6h-paper-dec25/rank.svg)](https://make.fun/bounty/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899)
[![Reward](https://make.fun/badge/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899/piratedyan-02/makefun-pumpfun-6h-paper-dec25/reward.svg)](https://make.fun/bounty/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899)

# Pump.fun 6H Paper Sprint (Dec 25)

Entry for ["Pump.fun 6H Paper Sprint (Dec 25): Free Entry, Top 10 Paid"](https://make.fun/bounty/u-anhtan7d123-pump-fun-6h-paper-sprint-dec-25-192eb899)
($2.01, 10 paid places, free entry, closes 2026-12-26 08:25 UTC / 15:25 WIB),
by @piratedyan-02.

Deterministic mean-reversion paper-trading bot for make.fun's pump.fun
replay template, reusing our own Dec-21 sprint strategy unchanged: buys
curves down 46-70% from their recent (3000-slot) high while buyers are
stepping in (at least 3 of the last 6 trades buys, the latest a buy) and
the curve holds at least 3.5 SOL real reserves, 0.16 SOL per position, at
most 10 main positions; a probe tier takes 0.02 SOL positions on
shallower 25-46% dips (at most 36). Exits sell the whole position at
+6%, -4.5%, or after 600 slots, with a 500-slot cooldown. At most 2 new
entries per batch; buys pause when free cash falls below 1 SOL.

`vendor/makefun-bot.ts` is the bounty kit's SDK shim, vendored byte for
byte. Deterministic by construction: no clock, no randomness, no I/O, no
network; every decision is a pure function of the batches sent, so the two
graded executions produce identical action logs.

MIT license.
Handed-over entry: graded and ranked, but ineligible for the prize without a recorded-session transcript bundle; submission needs the account owner's Phantom signing (BZqfVCmQQptUSuoCRB4dSgyiYzkkBqPvZ2HgiJWx25Cp).
