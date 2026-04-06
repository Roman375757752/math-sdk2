/**
 * Client-side round simulation aligned with `games/bottle_flip/gamestate.py` / `game_config.py`.
 * Used for local RGS demo only; production uses server books.
 */
import type { BookEventBottleWinInfo, BookEventFinalWin, BottleStep } from './typesBookEvent';

const P_LAND = 0.5;
const ALPHA = 0.42;
const K_MAX = 20;
const TARGET_RTP = 0.97;
const WINCAP = 5000;
/** From `GameConfig().multiplier_scale` for default tuning. */
const MULTIPLIER_SCALE = 1.001289;

function tierMultiplier(successTier: number): number {
	const raw = MULTIPLIER_SCALE * TARGET_RTP * 2 ** successTier;
	return Math.round(Math.min(WINCAP, raw) * 100) / 100;
}

export type SimulatedRound = {
	events: [BookEventBottleWinInfo, BookEventFinalWin];
	payoutMultiplier: number;
	totalWinCents: number;
};

export function simulateBottleRound(): SimulatedRound {
	const steps: BottleStep[] = [];
	let successes = 0;
	let flipIdx = 0;
	let result: BookEventBottleWinInfo['result'] = 'bust';
	let payout = 0;

	while (true) {
		flipIdx += 1;
		const landed = Math.random() < P_LAND;
		steps.push({ flipIndex: flipIdx, landed });

		if (!landed) {
			result = 'bust';
			payout = 0;
			break;
		}

		successes += 1;
		const payoutIfBank = tierMultiplier(successes);

		if (successes >= K_MAX) {
			steps.push({
				phase: 'bank',
				reason: 'max_depth',
				tier: successes,
				multiplier: payoutIfBank,
			});
			result = 'forced_cap';
			payout = payoutIfBank;
			break;
		}

		if (Math.random() < ALPHA) {
			steps.push({
				phase: 'bank',
				reason: 'cashout',
				tier: successes,
				multiplier: payoutIfBank,
			});
			result = 'cashed';
			payout = payoutIfBank;
			break;
		}

		steps.push({ phase: 'continue', tierAfterFlip: successes });
	}

	const totalWinCents = Math.round(payout * 100);
	const payoutMultiplier = totalWinCents / 100;

	const winInfo: BookEventBottleWinInfo = {
		index: 0,
		type: 'winInfo',
		game: 'bottle_flip',
		result,
		steps,
		successStreak: successes,
		totalWin: totalWinCents,
	};

	const finalWin: BookEventFinalWin = {
		index: 1,
		type: 'finalWin',
		amount: totalWinCents,
	};

	return {
		events: [winInfo, finalWin],
		payoutMultiplier,
		totalWinCents,
	};
}
