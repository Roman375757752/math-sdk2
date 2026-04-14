/**
 * English copy for `Game.svelte` only — does not depend on Lingui / `?lang=` / host.
 * Modals still use `context.i18nDerived` from shared packages.
 */
export const gameHudEn = {
	balanceLabel: () => 'Balance',
	betLabel: () => 'Bet',
	turboLabel: () => 'Turbo',
	settingsLabel: () => 'Settings',
	menuBetTitle: () => 'Menu',
	betMenuAria: () => 'Bet menu',
	turboAria: () => 'Turbo: faster animations',
	settingsAria: () => 'Settings',

	bottleRulesHint: (maxK: number) =>
		`Each toss is random (50/50). After a successful landing you choose: take the tier multiplier or continue the streak. ${maxK} successes in a row — auto cash-out at the cap.`,

	ladderAria: () => 'Multiplier ladder for successful landings',
	ladderMoreSuffix: (mult: string) => `… up to ×${mult}`,

	resultBust: () => 'Bust',
	resultCashed: () => 'Cash out',
	resultCap: () => 'Cap',

	tagInRound: () => 'In play',
	streakWins: (n: number) => `Streak: ${n}`,
	bestStreak: (n: number) => `Best streak: ${n}`,
	roundMult: (mult: string) => `Round ×${mult}`,
	ready: () => 'Ready to play',

	outcomeWin: () => 'Win',
	outcomeLose: () => 'No win',
	outcomeBust: () => "The bottle didn't land — the bet is lost.",
	outcomeNoBank: () => "You didn't take the bank — no payout this round.",

	choiceHintInteractive: () =>
		'Take the multiplier or continue — both are fair; the next toss is 50/50 again.',
	choiceHintBook: () =>
		'Take the multiplier or continue — both are fair; the next toss is 50/50 again.',

	takePlain: () => 'Take',
	takeMult: (mult: string) => `Take ×${mult}`,
	continuePlaying: () => 'Continue playing',
	play: () => 'Play',
	playAgain: () => 'Play again',
	toss: () => 'Toss',

	nudgeWrongContinue: () => '',
	nudgeWrongBank: () => '',
};
