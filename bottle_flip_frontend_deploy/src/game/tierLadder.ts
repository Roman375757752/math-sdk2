/** Совпадает с `games/bottle_flip/game_config.py` (множители m(k)). */
export const BOTTLE_K_MAX = 20;
const MULTIPLIER_SCALE = 1.001289;
const TARGET_RTP = 0.97;
const WINCAP = 5000;

export function bottleTierMultiplier(successTier: number): number {
	const raw = MULTIPLIER_SCALE * TARGET_RTP * 2 ** successTier;
	return Math.round(Math.min(WINCAP, raw) * 100) / 100;
}

/** Ступени для шкалы UI (1 … maxTier). */
export function bottleLadderTicks(maxTier: number = BOTTLE_K_MAX): { tier: number; mult: number }[] {
	const n = Math.max(1, Math.min(maxTier, BOTTLE_K_MAX));
	return Array.from({ length: n }, (_, i) => {
		const tier = i + 1;
		return { tier, mult: bottleTierMultiplier(tier) };
	});
}
