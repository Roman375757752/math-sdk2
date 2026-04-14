import { API_AMOUNT_MULTIPLIER } from 'constants-shared/bet';

import { interactiveRoundBridge } from './interactiveRoundBridge';
import type { BookEvent, BottleStep } from './typesBookEvent';

let fetchPatched = false;
let balance = 0;
let roundSeq = 1;
let activeRound: { id: number; stake: number; settled: boolean } | null = null;

function jsonResponse(data: object) {
	return new Response(JSON.stringify(data), {
		status: 200,
		headers: { 'Content-Type': 'application/json' },
	});
}

/**
 * In-memory RGS when `rgs_url` is missing. Full flow: authenticate → play → end-round.
 * Disable with `?local_rgs=0` or use a real `rgs_url` query param.
 */
export function installLocalRgsMock() {
	if (fetchPatched || typeof window === 'undefined') return;
	fetchPatched = true;
	balance = 1000 * API_AMOUNT_MULTIPLIER;

	const orig = window.fetch.bind(window);

	window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const url =
			typeof input === 'string'
				? input
				: input instanceof URL
					? input.href
					: (input as Request).url;

		const isWallet =
			url.includes('/wallet/authenticate') ||
			url.includes('/wallet/play') ||
			url.includes('/wallet/end-round');

		if (!isWallet) return orig(input, init);

		if (url.includes('/wallet/authenticate')) {
			return jsonResponse({
				balance: { amount: balance, currency: 'USD' },
				config: {
					betLevels: [0.5, 1, 2, 5, 10, 20, 50, 100].map((x) =>
						Math.round(x * API_AMOUNT_MULTIPLIER),
					),
					defaultBetLevel: API_AMOUNT_MULTIPLIER,
					jurisdiction: {
						socialCasino: false,
						disabledFullscreen: false,
						disabledTurbo: false,
						disabledSuperTurbo: false,
						disabledAutoplay: false,
						disabledSlamstop: false,
						disabledSpacebar: false,
						disabledBuyFeature: false,
						displayNetPosition: false,
						displayRTP: false,
						displaySessionTimer: false,
						minimumRoundDuration: 0,
					},
					betModes: {
						BASE: { mode: 'BASE', costMultiplier: 1, feature: true },
					},
				},
			});
		}

		if (url.includes('/wallet/play')) {
			const body = init?.body
				? (JSON.parse(init.body as string) as { amount: number; mode?: string })
				: { amount: 0 };
			const stake = body.amount;
			if (stake > balance) {
				return new Response(
					JSON.stringify({
						error: { code: 'INSUFFICIENT_FUNDS', message: 'Insufficient balance' },
					}),
					{ status: 400, headers: { 'Content-Type': 'application/json' } },
				);
			}
			interactiveRoundBridge.reset();
			// Use exact stake from API payload to avoid desync with UI state.
			interactiveRoundBridge.stakeApi = stake;
			balance -= stake;
			roundSeq += 1;
			activeRound = { id: roundSeq, stake, settled: false };

			const interactiveWinInfo = {
				index: 0,
				type: 'winInfo' as const,
				game: 'bottle_flip' as const,
				interactive: true,
				result: 'bust' as const,
				steps: [] as BottleStep[],
				successStreak: 0,
				totalWin: 0,
			};
			const interactiveFinalWin = {
				index: 1,
				type: 'finalWin' as const,
				amount: 0,
				fromInteractive: true,
			};
			const state: BookEvent[] = [interactiveWinInfo, interactiveFinalWin];

			// payoutMultiplier > 0 нужен, чтобы `createPrimaryMachines` выбрал `singleRoundWin` и вызвал
			// `end-round` — иначе баланс после раунда не подтянется (выплата только в end-round).
			return jsonResponse({
				balance: { amount: balance, currency: 'USD' },
				round: {
					roundID: roundSeq,
					amount: stake,
					payout: 0,
					payoutMultiplier: 1,
					active: true,
					mode: body.mode || 'BASE',
					event: null,
					state,
				},
			});
		}

		if (url.includes('/wallet/end-round')) {
			const body = init?.body
				? (JSON.parse(init.body as string) as { roundID?: number })
				: {};
			const endRoundId = body.roundID;

			// Idempotency guard: if host repeats end-round, do not credit payout twice.
			if (!activeRound || activeRound.settled) {
				return jsonResponse({
					balance: { amount: balance, currency: 'USD' },
					status: { statusCode: 'SUCCESS', statusMessage: 'OK' },
				});
			}
			if (typeof endRoundId === 'number' && endRoundId !== activeRound.id) {
				return jsonResponse({
					balance: { amount: balance, currency: 'USD' },
					status: { statusCode: 'SUCCESS', statusMessage: 'OK' },
				});
			}

			const mult = interactiveRoundBridge.totalWinCents / 100;
			const payout = Math.round(activeRound.stake * mult);
			balance += payout;
			activeRound.settled = true;
			interactiveRoundBridge.reset();

			return jsonResponse({
				balance: { amount: balance, currency: 'USD' },
				status: { statusCode: 'SUCCESS', statusMessage: 'OK' },
			});
		}

		return orig(input, init);
	};
}
