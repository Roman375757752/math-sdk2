import { stateI18nDerived } from 'state-shared';

import { i18nDerived as i18nDerivedUiPixi } from 'components-ui-pixi';
import { i18nDerived as i18nDerivedUiHtml } from 'components-ui-html';

const t = (key: string) => stateI18nDerived.translate(key);

export const i18nDerived = {
	...i18nDerivedUiPixi,
	...i18nDerivedUiHtml,
	home: () => t('HOME'),
	notTranslated: () => t('NOT TRANSLATED'),

	/** HUD — same keys as Stake / wallet UI */
	balanceLabel: () => t('BALANCE'),
	betLabel: () => t('BET'),
	turboLabel: () => t('TURBO'),
	settingsLabel: () => t('SETTINGS'),
	menuBetTitle: () => t('MENU'),
	betMenuAria: () => t('BET MENU'),
	turboAria: () => t('BF_TURBO_ARIA'),
	settingsAria: () => t('SETTINGS'),

	bottleRulesHint: (maxK: number) => t('BF_RULES_HINT').replace('{0}', String(maxK)),
	ladderAria: () => t('BF_LADDER_ARIA'),
	ladderMoreSuffix: (mult: string) => `${t('BF_LADDER_MORE')}×${mult}`,

	resultBust: () => t('BF_RESULT_BUST'),
	resultCashed: () => t('BF_RESULT_CASHED'),
	resultCap: () => t('BF_RESULT_CAP'),

	tagInRound: () => t('BF_IN_ROUND'),
	streakWins: (n: number) => `${t('BF_STREAK')}: ${n}`,
	bestStreak: (n: number) => `${t('BF_BEST_STREAK')}: ${n}`,
	roundMult: (mult: string) => `${t('BF_ROUND')}×${mult}`,
	ready: () => t('BF_READY'),

	outcomeWin: () => t('BF_OUTCOME_WIN'),
	outcomeLose: () => t('BF_OUTCOME_LOSE'),
	outcomeBust: () => t('BF_OUTCOME_BUST_TEXT'),
	outcomeNoBank: () => t('BF_OUTCOME_NO_BANK'),

	choiceHintInteractive: () => t('BF_CHOICE_HINT_I'),
	choiceHintBook: () => t('BF_CHOICE_HINT_B'),

	takePlain: () => t('BF_TAKE'),
	takeMult: (mult: string) => `${t('BF_TAKE')} ×${mult}`,
	continuePlaying: () => t('BF_CONTINUE'),
	play: () => t('BF_PLAY'),
	playAgain: () => t('BF_PLAY_AGAIN'),
	toss: () => t('BF_TOSS'),

	nudgeWrongContinue: () => t('BF_NUDGE_WRONG_CONTINUE'),
	nudgeWrongBank: () => t('BF_NUDGE_WRONG_BANK'),
};
