"""Bottle flip free-choice test math: no scripted bank/continue steps in winInfo."""

import random

from game_override import GameStateOverride
from src.events.event_constants import EventConstants


class GameState(GameStateOverride):
    """One simulation = one round; free-choice test variant (no scripted steps)."""

    def _play_ladder_round(self) -> tuple[float, list[dict], str, int]:
        """
        Returns (payout_multiplier, steps, result_code, success_streak).
        result_code: bust | cashed | forced_cap
        success_streak: consecutive lands before bust or at bank.
        """
        cfg = self.config
        p_land = cfg.bottle_flip_success_prob
        alpha = cfg.bottle_cashout_probability
        k_max = cfg.bottle_max_ladder_depth
        steps: list[dict] = []
        successes = 0
        flip_idx = 0

        while True:
            flip_idx += 1
            landed = random.random() < p_land
            steps.append({"flipIndex": flip_idx, "landed": landed})
            if not landed:
                return 0.0, steps, "bust", successes

            successes += 1
            payout_if_bank = cfg.tier_multiplier(successes)

            if successes >= k_max:
                # No scripted phase step: FE should expose user-choice controls itself.
                return payout_if_bank, steps, "forced_cap", successes

            if random.random() < alpha:
                return payout_if_bank, steps, "cashed", successes
            # Continue path is implicit (next flip event), no scripted "phase: continue".

    def run_spin(self, sim, simulation_seed=None):
        """
        Free-choice test contract:
        - emit interactive `winInfo` with empty steps (no scripted bank/continue path)
        - emit `finalWin` with `fromInteractive: true` so FE uses player-driven outcome
        """
        self.reset_seed(sim, seed_override=simulation_seed)
        self.repeat = True
        while self.repeat:
            self.reset_book()

            # Static placeholder values; FE computes actual outcome from player choices.
            payout = 0.0
            self.win_manager.update_spinwin(payout)
            self.win_manager.update_gametype_wins(self.gametype)

            win_info = {
                "index": len(self.book.events),
                "type": EventConstants.WIN_DATA.value,  # "winInfo"
                "game": "bottle_flip",
                "interactive": True,
                "result": "bust",
                "steps": [],
                "successStreak": 0,
                "totalWin": 0,
            }
            self.book.add_event(win_info)

            final_win = {
                "index": len(self.book.events),
                "type": "finalWin",
                "amount": 0,
                "fromInteractive": True,
            }
            self.book.add_event(final_win)
            self.repeat = False

        self.imprint_wins()

    def run_freespin(self):
        pass
