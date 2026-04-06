/**
 * Локальный RGS: после интерактивного раунда выплата подхватывается в `end-round`
 * (ставка уже списана в `play`).
 */
export const interactiveRoundBridge = {
	stakeApi: 0,
	totalWinCents: 0,
	reset() {
		this.stakeApi = 0;
		this.totalWinCents = 0;
	},
};
