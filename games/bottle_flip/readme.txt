Bottle Flip Challenge — math (Markov ladder)

GAME MODEL (published round = one book row)
- First flip and each further flip: lands with probability bottle_flip_success_prob (default 0.5).
- If a flip does not land before any bank: round pays 0 (result "bust").
- After k successful landings (k < bottle_max_ladder_depth): with probability
  bottle_cashout_probability the round banks tier multiplier m(k) (result "cashed");
  otherwise the player "risks" and another flip is played.
- After bottle_max_ladder_depth successes in a row: forced bank m(k) (result "forced_cap").

MULTIPLIERS
- m(k) = min(wincap, round(multiplier_scale * target_rtp * 2^k, 2)).
- multiplier_scale is computed in GameConfig so the theoretical expected payout
  for stake 1 equals rtp (default 0.97), given p, alpha, k_max and wincap.

FRONTEND CONTRACT (event type = winInfo, first event in the book row)
- game: "bottle_flip"
- result: "bust" | "cashed" | "forced_cap"
- successStreak: int — successful landings in a row before bust or at bank
- totalWin: int — payout in hundredths of stake (same convention as payoutMultiplier cents)
- steps: ordered list:
  * Each flip: { "flipIndex": int, "landed": bool }
  * After a successful flip (if not yet banking): either
    { "phase": "continue", "tierAfterFlip": int } or
    { "phase": "bank", "reason": "cashout"|"max_depth", "tier": int, "multiplier": float }
- Book-level payoutMultiplier (int) = final multiplier * 100; must match CSV row.

TUNING (game_config.py)
- bottle_cashout_probability: higher → safer playstyle in the aggregate policy (still static books).
- bottle_max_ladder_depth: cap on streak length.
- bottle_flip_success_prob: keep 0.5 unless you change the game design.
- After edits, re-run simulations; scale is recomputed on startup.

RNG
- Per-simulation seed comes from the engine (sim / simulation_seed + 1). Do not use a
  “spread” hash on the seed for this game: many flips per round need i.i.d.-like averages
  so empirical RTP matches the closed-form ladder EV (~target rtp).

PRODUCTION WORKFLOW (Stake Math SDK)
- Run large batches (e.g. 100k+ sims) and compression True so publish_files contains
  index.json, lookUpTable_base_0.csv, books_base.jsonl.zst.
- Use optimization_program (Rust) to adjust LUT weights to exact RTP targets if required.

NOTE ON "PLAYER CHOICE"
- The math encodes a fixed random cash-out policy (Bernoulli after each success) so each
  round fits one static book entry. The UI should replay `steps` as the story of the round.
- True server-side choice per click would need a different RGS contract (multi-call round).
