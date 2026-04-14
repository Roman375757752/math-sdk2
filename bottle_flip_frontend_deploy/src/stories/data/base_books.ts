	/** Sample books matching math `bottle_flip` winInfo + finalWin (amount = totalWin cents). */
export default [
	{
		id: 1,
		payoutMultiplier: 0,
		events: [
			{
				index: 0,
				type: 'winInfo' as const,
				game: 'bottle_flip' as const,
				result: 'bust' as const,
				successStreak: 0,
				totalWin: 0,
				steps: [{ flipIndex: 1, landed: false }],
			},
			{ index: 1, type: 'finalWin' as const, amount: 0 },
		],
		criteria: 'bust_first_flip',
		baseGameWins: 0,
		freeGameWins: 0,
	},
	{
		id: 2,
		payoutMultiplier: 1.94,
		events: [
			{
				index: 0,
				type: 'winInfo' as const,
				game: 'bottle_flip' as const,
				result: 'cashed' as const,
				successStreak: 1,
				totalWin: 194,
				steps: [
					{ flipIndex: 1, landed: true },
					{ phase: 'bank' as const, reason: 'cashout' as const, tier: 1, multiplier: 1.94 },
				],
			},
			{ index: 1, type: 'finalWin' as const, amount: 194 },
		],
		criteria: 'cashout_tier1',
		baseGameWins: 1.94,
		freeGameWins: 0,
	},
	{
		id: 3,
		payoutMultiplier: 0,
		events: [
			{
				index: 0,
				type: 'winInfo' as const,
				game: 'bottle_flip' as const,
				result: 'bust' as const,
				successStreak: 1,
				totalWin: 0,
				steps: [
					{ flipIndex: 1, landed: true },
					{ phase: 'continue' as const, tierAfterFlip: 1 },
					{ flipIndex: 2, landed: false },
				],
			},
			{ index: 1, type: 'finalWin' as const, amount: 0 },
		],
		criteria: 'risk_then_bust',
		baseGameWins: 0,
		freeGameWins: 0,
	},
];
