Bottle Flip Free Choice (test) — separate math sandbox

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

FRONTEND CONTRACT (free-choice test)
- game: "bottle_flip"
- winInfo:
  * "interactive": true
  * "steps": []
  * "result": "bust" (placeholder)
  * "successStreak": 0
  * "totalWin": 0
- finalWin:
  * "type": "finalWin"
  * "amount": 0
  * "fromInteractive": true
- Interpretation: frontend owns player-choice flow and computes actual outcome.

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

NOTE
- This folder is intentionally separate from `games/bottle_flip` for A/B testing.
- It does not modify the original production math folder.
