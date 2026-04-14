"""Bottle flip ladder — Markov model with cash-out probability (target RTP)."""

from src.config.config import Config
from src.config.distributions import Distribution
from src.config.betmode import BetMode


class GameConfig(Config):
    """
    One round:
    - Each flip lands (50/50). On fail before cash-out: payout 0.
    - After k successes (k < max_depth): with probability `cashout_probability`
      the player banks tier multiplier m(k); otherwise they flip again.
    - After `max_depth` successes in a row: forced bank m(max_depth).

    Multipliers follow m(k) ≈ scale * rtp * 2^k (capped by wincap); `scale` is
    solved so the theoretical round RTP equals `self.rtp`.
    """

    def __init__(self):
        super().__init__()
        self.game_id = "bottle_flip_freechoice"
        self.provider_number = 0
        self.working_name = "Bottle Flip Free Choice (test)"
        self.wincap = 5000.0
        self.win_type = "other"
        self.rtp = 0.97
        self.construct_paths()

        self.target_rtp = 0.97
        self.bottle_flip_success_prob = 0.5
        # After each successful landing (below max depth), bank with this probability.
        self.bottle_cashout_probability = 0.42
        self.bottle_max_ladder_depth = 20

        self.multiplier_scale = self._solve_multiplier_scale()

        self.num_reels = 0
        self.num_rows = [0] * self.num_reels
        self.paytable = {}
        self.include_padding = False
        self.special_symbols = {"wild": [], "scatter": [], "multiplier": []}

        self.freespin_triggers = {self.basegame_type: {}, self.freegame_type: {}}
        self.anticipation_triggers = {self.basegame_type: 0, self.freegame_type: 0}

        self.bet_modes = [
            BetMode(
                name="base",
                cost=1.0,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=False,
                distributions=[
                    Distribution(
                        criteria="basegame",
                        quota=1.0,
                        conditions={
                            "reel_weights": {},
                            "force_wincap": False,
                            "force_freegame": False,
                        },
                    ),
                ],
            ),
        ]

    def tier_multiplier(self, success_tier: int) -> float:
        """Banked multiplier after `success_tier` consecutive successful landings."""
        raw = self.multiplier_scale * self.target_rtp * (2**success_tier)
        return round(min(self.wincap, raw), 2)

    def _ladder_ev(self, scale: float) -> float:
        """Expected payout for stake=1 from backward recursion (includes first flip)."""
        k_max = self.bottle_max_ladder_depth
        alpha = self.bottle_cashout_probability
        p = self.bottle_flip_success_prob
        if k_max < 1:
            return 0.0

        m = [0.0] * (k_max + 1)
        for k in range(1, k_max + 1):
            raw = scale * self.target_rtp * (2**k)
            m[k] = round(min(self.wincap, raw), 2)

        if k_max == 1:
            return p * m[1]

        # C[k] = EV at decision point after exactly k successes (k < k_max).
        c = [0.0] * (k_max + 1)
        c[k_max - 1] = alpha * m[k_max - 1] + (1.0 - alpha) * p * m[k_max]
        for k in range(k_max - 2, 0, -1):
            c[k] = alpha * m[k] + (1.0 - alpha) * p * c[k + 1]

        return p * c[1]

    def _solve_multiplier_scale(self) -> float:
        target = self.rtp
        lo, hi = 0.05, 8.0
        for _ in range(56):
            mid = (lo + hi) / 2.0
            if self._ladder_ev(mid) < target:
                lo = mid
            else:
                hi = mid
        return round((lo + hi) / 2.0, 6)
