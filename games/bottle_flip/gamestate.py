"""Bottle flip: simulate full ladder round for one book entry (FE replays `steps`)."""

import random

from game_override import GameStateOverride
from src.events.event_constants import EventConstants


class GameState(GameStateOverride):
    """One simulation = one round; policy (cash-out probability) is fixed in config for published math."""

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
                steps.append(
                    {
                        "phase": "bank",
                        "reason": "max_depth",
                        "tier": successes,
                        "multiplier": payout_if_bank,
                    }
                )
                return payout_if_bank, steps, "forced_cap", successes

            if random.random() < alpha:
                steps.append(
                    {
                        "phase": "bank",
                        "reason": "cashout",
                        "tier": successes,
                        "multiplier": payout_if_bank,
                    }
                )
                return payout_if_bank, steps, "cashed", successes

            steps.append({"phase": "continue", "tierAfterFlip": successes})

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim, seed_override=simulation_seed)
        self.repeat = True
        while self.repeat:
            self.reset_book()

            payout, steps, result_code, streak = self._play_ladder_round()
            self.win_manager.update_spinwin(payout)
            self.win_manager.update_gametype_wins(self.gametype)

            game_event = {
                "index": len(self.book.events),
                "type": EventConstants.WIN_DATA.value,
                "game": "bottle_flip",
                "result": result_code,
                "steps": steps,
                "successStreak": streak,
                "totalWin": int(round(payout * 100, 0)),
            }
            self.book.add_event(game_event)
            self.evaluate_finalwin()

        self.imprint_wins()

    def run_freespin(self):
        pass
