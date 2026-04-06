import type { BetType } from 'rgs-requests';

/** One entry in `steps` from math (flip, decision, or bank). */
export type BottleStep =
	| { flipIndex: number; landed: boolean }
	| { phase: 'continue'; tierAfterFlip: number }
	| { phase: 'bank'; reason: 'cashout' | 'max_depth'; tier: number; multiplier: number };

export type BookEventBottleWinInfo = {
	index: number;
	type: 'winInfo';
	game: 'bottle_flip';
	/** Локальный демо-режим: шаги и исход строятся в UI, не из заранее записанной книги. */
	interactive?: boolean;
	result: 'bust' | 'cashed' | 'forced_cap';
	steps: BottleStep[];
	successStreak: number;
	totalWin: number;
};

export type BookEventFinalWin = {
	index: number;
	type: 'finalWin';
	amount: number;
	/** Сумма берётся из `interactiveRoundBridge` после раунда (локальный RGS). */
	fromInteractive?: boolean;
};

export type BookEvent = BookEventBottleWinInfo | BookEventFinalWin;

export type Bet = BetType<BookEvent>;
export type BookEventOfType<T> = Extract<BookEvent, { type: T }>;
export type BookEventContext = { bookEvents: BookEvent[] };
