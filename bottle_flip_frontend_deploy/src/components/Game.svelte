<script lang="ts">
	import './app.css';

	import { Modals, GameVersion } from 'components-ui-html';
	import { API_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
	import { PUBLIC_CHROMATIC } from 'envs';
	import { stateBet, stateBetDerived, stateConfig, stateModal } from 'state-shared';
	import { bookEventAmountToBetAmountMultiplier, bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForTimeout } from 'utils-shared/wait';

	import BottleSvg from './BottleSvg.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import { getContext } from '../game/context';
	import { interactiveRoundBridge } from '../game/interactiveRoundBridge';
	import type { BookEventBottleWinInfo, BookEventFinalWin, BottleStep } from '../game/typesBookEvent';
	import { bottleLadderTicks, bottleTierMultiplier, BOTTLE_K_MAX } from '../game/tierLadder';

	const context = getContext();

	const LADDER_VISIBLE_TIERS = 12;
	const ladderTicks = bottleLadderTicks(LADDER_VISIBLE_TIERS);

	let roundWinInfo = $state<BookEventBottleWinInfo | null>(null);
	let stepPtr = $state(0);
	let flipAnimating = $state(false);
	/** Успешный бросок: выбор «забрать» / «продолжить» (обе кнопки нажимаются; сценарий книги подсказкой). */
	let landedAwaitingAck = $state(false);
	let playbackResolve = $state<(() => void) | null>(null);
	let landChoiceNudge = $state('');

	let lastRoundMeta = $state<{
		result: BookEventBottleWinInfo['result'];
		successStreak: number;
	} | null>(null);
	let lastBookWinAmount = $state(0);

	function isFlipStep(s: BottleStep): s is { flipIndex: number; landed: boolean } {
		return 'flipIndex' in s;
	}

	function countLandingsBefore(steps: BottleStep[], beforeIndex: number): number {
		let n = 0;
		for (let i = 0; i < beforeIndex; i++) {
			const x = steps[i];
			if (isFlipStep(x) && x.landed) n++;
		}
		return n;
	}

	function interactiveRoundEnded(info: BookEventBottleWinInfo, ptr: number): boolean {
		const { steps } = info;
		if (ptr < steps.length) return false;
		const last = steps.at(-1);
		if (!last) return false;
		if (isFlipStep(last) && !last.landed) return true;
		if ('phase' in last && last.phase === 'bank') return true;
		if ('phase' in last && last.phase === 'continue') return false;
		return false;
	}

	function money(amount: number) {
		return new Intl.NumberFormat(undefined, {
			style: 'currency',
			currency: stateBet.currency || 'USD',
			minimumFractionDigits: 2,
			maximumFractionDigits: 2,
		}).format(amount);
	}

	function betLevels(): number[] {
		return stateConfig.betAmountOptions?.length ? stateConfig.betAmountOptions : [1, 2, 5, 10, 20, 50, 100];
	}

	function betLevelIndex(): number {
		const levels = betLevels();
		const a = stateBet.betAmount;
		let i = levels.findIndex((x) => Math.abs(x - a) < 1e-6);
		if (i >= 0) return i;
		return levels.reduce(
			(best, x, idx) =>
				Math.abs(x - a) < Math.abs(levels[best]! - a) ? idx : best,
			0,
		);
	}

	function betCostMultiplierUi(): number {
		const m = stateBetDerived.activeBetMode();
		if (!m) return 1;
		return m.type === 'activate' ? m.costMultiplier : 1;
	}

	/** Максимальный индекс ступени из config, который ещё не превышает баланс (с учётом cost множителя режима). */
	const affordableBetStepIndex = $derived.by(() => {
		const levels = betLevels();
		if (!levels.length) return 0;
		const maxBet = stateBet.balanceAmount / betCostMultiplierUi();
		let idx = 0;
		for (let i = 0; i < levels.length; i++) {
			if (levels[i]! <= maxBet + 1e-9) idx = i;
			else break;
		}
		return idx;
	});

	const effectiveBetStepIndex = $derived.by(() =>
		Math.min(betLevelIndex(), affordableBetStepIndex),
	);

	function showInsufficientFundsModal() {
		stateModal.modal = { name: 'autoSpinMessage', message: 'insufficientFunds' };
	}

	function openBetMenu() {
		if (roundWinInfo !== null) return;
		stateModal.modal = { name: 'betAmountMenu' };
	}

	function openSettings() {
		stateModal.modal = { name: 'settings' };
	}

	function bumpBet(delta: number) {
		const levels = betLevels();
		if (!levels.length) return;
		const cap = affordableBetStepIndex;
		const i = Math.min(betLevelIndex(), cap);
		if (delta > 0 && i >= cap) {
			showInsufficientFundsModal();
			return;
		}
		const next = Math.min(cap, Math.max(0, i + delta));
		stateBetDerived.setBetAmount(levels[next]!);
	}

	function toggleTurbo() {
		/* persistent: иначе при isTurboLocked (space-hold / общий UI) клик игнорируется */
		stateBetDerived.updateIsTurbo(!stateBet.isTurbo, { persistent: true });
	}

	const inRound = $derived(roundWinInfo !== null);

	const activeTier = $derived.by(() => {
		if (!roundWinInfo) return 0;
		return countLandingsBefore(roundWinInfo.steps, stepPtr);
	});

	const stepsDone = $derived.by(() => {
		if (!roundWinInfo) return false;
		if (roundWinInfo.interactive) return interactiveRoundEnded(roundWinInfo, stepPtr);
		return stepPtr >= roundWinInfo.steps.length;
	});

	const landedChoiceTier = $derived.by(() => {
		if (!roundWinInfo || !landedAwaitingAck) return 0;
		return countLandingsBefore(roundWinInfo.steps, stepPtr);
	});

	const postLandStep = $derived.by((): BottleStep | null => {
		if (!roundWinInfo || !landedAwaitingAck) return null;
		const cur = roundWinInfo.steps[stepPtr];
		if (cur) return cur;
		if (roundWinInfo.interactive) {
			return { phase: 'continue', tierAfterFlip: landedChoiceTier };
		}
		return null;
	});

	type SvgPose = 'idle' | 'air' | 'landed' | 'fail';

	const svgPose = $derived.by((): SvgPose => {
		if (flipAnimating) return 'air';
		if (landedAwaitingAck) return 'landed';
		if (!roundWinInfo) {
			if (lastRoundMeta?.result === 'bust') return 'fail';
			return 'idle';
		}
		if (stepPtr > 0) {
			const prev = roundWinInfo.steps[stepPtr - 1];
			if (prev && isFlipStep(prev) && !prev.landed) return 'fail';
		}
		return 'idle';
	});

	/** При «вылет» внутри SVG рисуем стоячую бутылку; поворот «на бок» на .bf-bottle-wrap--laid */
	const bottleDrawPose = $derived.by((): 'idle' | 'air' | 'landed' => {
		const p = svgPose;
		return p === 'fail' ? 'idle' : p;
	});

	/** Исход текущего броска для анимации (подъём → 2 оборота → приземление / вылет) */
	const flipTossLand = $derived.by(() => {
		if (!roundWinInfo || !flipAnimating) return true;
		const s = roundWinInfo.steps[stepPtr];
		if (s && isFlipStep(s)) return s.landed;
		return true;
	});

	const primaryLabel = $derived.by(() => {
		if (!roundWinInfo || stepsDone || landedAwaitingAck) return '';
		if (roundWinInfo.interactive && stepPtr === roundWinInfo.steps.length) return 'Подбросить';
		const s = roundWinInfo.steps[stepPtr];
		if (!s) return '';
		if (isFlipStep(s)) return 'Подбросить';
		if (s.phase === 'continue') return 'Продолжить играть';
		return `Забрать ×${s.multiplier.toFixed(2)}`;
	});

	function tryFinishPlayback() {
		if (!roundWinInfo) return;
		const done = roundWinInfo.interactive
			? interactiveRoundEnded(roundWinInfo, stepPtr)
			: stepPtr >= roundWinInfo.steps.length;
		if (!done) return;

		if (roundWinInfo.interactive) {
			const last = roundWinInfo.steps.at(-1);
			if (last && isFlipStep(last) && !last.landed) {
				roundWinInfo.result = 'bust';
				roundWinInfo.totalWin = 0;
				roundWinInfo.successStreak = countLandingsBefore(
					roundWinInfo.steps,
					roundWinInfo.steps.length,
				);
			}
			interactiveRoundBridge.totalWinCents = roundWinInfo.totalWin;
		}

		lastBookWinAmount = roundWinInfo.totalWin;
		lastRoundMeta = {
			result: roundWinInfo.result,
			successStreak: roundWinInfo.successStreak,
		};
		landedAwaitingAck = false;
		playbackResolve?.();
		playbackResolve = null;
		roundWinInfo = null;
		stepPtr = 0;
		flipAnimating = false;
	}

	function onTakeBank() {
		if (!roundWinInfo || flipAnimating || stepsDone || !landedAwaitingAck) return;
		if (roundWinInfo.interactive) {
			landChoiceNudge = '';
			const successes = countLandingsBefore(roundWinInfo.steps, stepPtr);
			const mult = bottleTierMultiplier(successes);
			roundWinInfo = {
				...roundWinInfo,
				steps: [
					...roundWinInfo.steps,
					{
						phase: 'bank',
						reason: 'cashout',
						tier: successes,
						multiplier: mult,
					},
				],
				result: 'cashed',
				successStreak: successes,
				totalWin: Math.round(mult * 100),
			};
			landedAwaitingAck = false;
			stepPtr++;
			tryFinishPlayback();
			return;
		}
		const cur = roundWinInfo.steps[stepPtr];
		if (!cur || cur.phase !== 'bank') {
			landChoiceNudge =
				'В этом раунде по записанному сценарию нужно продолжить — нажмите «Продолжить играть». Исход уже зафиксирован.';
			return;
		}
		landChoiceNudge = '';
		landedAwaitingAck = false;
		stepPtr++;
		tryFinishPlayback();
	}

	function onContinuePlay() {
		if (!roundWinInfo || flipAnimating || stepsDone || !landedAwaitingAck) return;
		if (roundWinInfo.interactive) {
			landChoiceNudge = '';
			const successes = countLandingsBefore(roundWinInfo.steps, stepPtr);
			roundWinInfo = {
				...roundWinInfo,
				steps: [...roundWinInfo.steps, { phase: 'continue', tierAfterFlip: successes }],
			};
			landedAwaitingAck = false;
			stepPtr++;
			tryFinishPlayback();
			return;
		}
		const cur = roundWinInfo.steps[stepPtr];
		if (!cur || cur.phase !== 'continue') {
			landChoiceNudge =
				'В этом раунде по сценарию — кэшаут. Нажмите «Забрать». Выплата от этого не меняется.';
			return;
		}
		landChoiceNudge = '';
		landedAwaitingAck = false;
		stepPtr++;
		tryFinishPlayback();
	}

	async function onPrimaryRoundAction() {
		if (!roundWinInfo || flipAnimating || stepsDone || landedAwaitingAck) return;

		if (roundWinInfo.interactive && stepPtr === roundWinInfo.steps.length) {
			const flipIdx = 1 + roundWinInfo.steps.filter(isFlipStep).length;
			const landed = Math.random() < 0.5;
			roundWinInfo = {
				...roundWinInfo,
				steps: [...roundWinInfo.steps, { flipIndex: flipIdx, landed }],
			};
		}

		const s = roundWinInfo.steps[stepPtr];
		if (!s) return;

		if (isFlipStep(s)) {
			flipAnimating = true;
			const ms = stateBet.isTurbo ? 450 : 1400;
			await waitForTimeout(ms);
			flipAnimating = false;

			if (s.landed) {
				stepPtr++;
				const successes = countLandingsBefore(roundWinInfo.steps, stepPtr);
				if (roundWinInfo.interactive && successes >= BOTTLE_K_MAX) {
					const mult = bottleTierMultiplier(successes);
					roundWinInfo = {
						...roundWinInfo,
						steps: [
							...roundWinInfo.steps,
							{
								phase: 'bank',
								reason: 'max_depth',
								tier: successes,
								multiplier: mult,
							},
						],
						result: 'forced_cap',
						successStreak: successes,
						totalWin: Math.round(mult * 100),
					};
					stepPtr++;
					landedAwaitingAck = false;
					tryFinishPlayback();
					return;
				}
				landedAwaitingAck = true;
			} else {
				stepPtr++;
				landedAwaitingAck = false;
			}
			tryFinishPlayback();
			return;
		}

		if (s.phase === 'continue' || s.phase === 'bank') {
			stepPtr++;
			tryFinishPlayback();
		}
	}

	async function chromaticAutoplayBook(info: BookEventBottleWinInfo) {
		while (roundWinInfo === info) {
			const done = info.interactive
				? interactiveRoundEnded(info, stepPtr)
				: stepPtr >= info.steps.length;
			if (done) break;
			await waitForTimeout(stateBet.isTurbo ? 40 : 120);
			if (landedAwaitingAck) {
				if (info.interactive) {
					if (Math.random() < 0.42) onTakeBank();
					else onContinuePlay();
				} else {
					const cur = info.steps[stepPtr];
					if (cur?.phase === 'bank') onTakeBank();
					else if (cur?.phase === 'continue') onContinuePlay();
					else break;
				}
			} else {
				await onPrimaryRoundAction();
			}
		}
	}

	function playRound() {
		if (!stateBetDerived.isBetCostAvailable()) {
			showInsufficientFundsModal();
			return;
		}
		lastRoundMeta = null;
		lastBookWinAmount = 0;
		landedAwaitingAck = false;
		landChoiceNudge = '';
		context.eventEmitter.broadcast({ type: 'bet' });
	}

	context.eventEmitter.subscribeOnMount({
		winInfo: async ({ data }) => {
			interactiveRoundBridge.reset();
			if (data.interactive) {
				interactiveRoundBridge.stakeApi = Math.round(stateBet.betAmount * API_AMOUNT_MULTIPLIER);
			}
			roundWinInfo = data;
			stepPtr = 0;
			flipAnimating = false;
			landedAwaitingAck = false;
			landChoiceNudge = '';
			if (PUBLIC_CHROMATIC) void chromaticAutoplayBook(data);
			await new Promise<void>((res) => {
				playbackResolve = res;
			});
		},
		finalWin: async ({ data }: { data: BookEventFinalWin }) => {
			if (!data.fromInteractive) lastBookWinAmount = data.amount;
		},
	});
</script>

<EnableGameActor />

<div class="bf-shell">
	<div class="bf-game">
		<header class="bf-hud">
			<div class="bf-hud-block">
				<span class="bf-label">Баланс</span>
				<span class="bf-value">{money(stateBet.balanceAmount)}</span>
			</div>
			<div class="bf-hud-block">
				<span class="bf-label">Ставка</span>
				<div class="bf-bet-row">
					<button
						type="button"
						class="bf-icon-btn"
						disabled={inRound || effectiveBetStepIndex <= 0}
						onclick={() => bumpBet(-1)}>−</button>
					<span class="bf-value">{money(stateBetDerived.betCost())}</span>
					<button
						type="button"
						class="bf-icon-btn"
						disabled={inRound}
						onclick={() => bumpBet(1)}>+</button>
					<button
						type="button"
						class="bf-icon-btn bf-icon-btn--symbol"
						disabled={inRound}
						onclick={openBetMenu}
						title="Меню ставки"
						aria-label="Меню ставки">☰</button>
				</div>
			</div>
			<div class="bf-hud-tools">
				<div class="bf-turbo-wrap">
					<span class="bf-label bf-turbo-label">Турбо</span>
					<button
						type="button"
						class="bf-turbo-switch"
						class:bf-turbo-switch--on={stateBet.isTurbo}
						onclick={toggleTurbo}
						role="switch"
						aria-checked={stateBet.isTurbo}
						aria-label="Турбо: ускорить анимации"></button>
				</div>
				<button
					type="button"
					class="bf-icon-btn bf-icon-btn--symbol"
					onclick={openSettings}
					title="Настройки"
					aria-label="Настройки">⚙</button>
			</div>
		</header>

		<section class="bf-stage">
			<p class="bf-hint bf-hint--top">
				Каждый подброс случаен (50/50). После удачного приземления вы сами решаете: забрать множитель по ступени или
				продолжить серию. {BOTTLE_K_MAX} успехов подряд — автокэшаут по лимиту. Режим с заранее записанной «книгой»
				(RGS / Storybook) оставляет подсказки по сценарию.
			</p>

			<div class="bf-ladder" aria-label="Шкала множителей по успешным приземлениям">
				{#each ladderTicks as t (t.tier)}
					<div
						class="bf-ladder-tick"
						class:bf-ladder-tick--active={activeTier >= t.tier}
						class:bf-ladder-tick--cap={t.tier === LADDER_VISIBLE_TIERS && BOTTLE_K_MAX > LADDER_VISIBLE_TIERS}>
						<span class="bf-ladder-tier">{t.tier}</span>
						<span class="bf-ladder-mult">×{t.mult >= 100 ? Math.round(t.mult) : t.mult.toFixed(2)}</span>
					</div>
				{/each}
				{#if BOTTLE_K_MAX > LADDER_VISIBLE_TIERS}
					<span class="bf-ladder-more">… до ×{bottleLadderTicks(BOTTLE_K_MAX).at(-1)?.mult.toFixed(0) ?? ''}</span>
				{/if}
			</div>

			<div class="bf-bottle-stage">
				<div
					class="bf-bottle-wrap"
					class:bf-bottle-wrap--laid={svgPose === 'fail'}
					style="--bf-toss-dur: {stateBet.isTurbo ? '0.45s' : '1.4s'}">
					<BottleSvg
						pose={bottleDrawPose}
						tossing={flipAnimating && svgPose !== 'fail'}
						tossLand={flipTossLand} />
				</div>
			</div>

			<div class="bf-status">
				{#if roundWinInfo}
					{#if roundWinInfo.interactive && !stepsDone}
						<span class="bf-tag bf-tag--ghost">В игре</span>
					{:else}
						<span class="bf-tag" data-result={roundWinInfo.result}>
							{roundWinInfo.result === 'bust'
								? 'Вылет'
								: roundWinInfo.result === 'cashed'
									? 'Кэшаут'
									: 'Лимит'}
						</span>
					{/if}
					<span class="bf-streak">Серия успехов: {activeTier}</span>
					<span class="bf-win"
						>Раунд ×{bookEventAmountToBetAmountMultiplier(roundWinInfo.totalWin).toFixed(2)}</span>
				{:else if lastRoundMeta}
					<span class="bf-tag" data-result={lastRoundMeta.result}>
						{lastRoundMeta.result === 'bust'
							? 'Вылет'
							: lastRoundMeta.result === 'cashed'
								? 'Кэшаут'
								: 'Лимит'}
					</span>
					<span class="bf-streak">Лучшая серия: {lastRoundMeta.successStreak}</span>
				{:else}
					<span class="bf-tag bf-tag--ghost">Готов к игре</span>
				{/if}
			</div>

			{#if lastRoundMeta && !roundWinInfo}
				<div class="bf-outcome" data-win={lastBookWinAmount > 0}>
					<div class="bf-outcome-title">{lastBookWinAmount > 0 ? 'Выигрыш' : 'Без выигрыша'}</div>
					{#if lastBookWinAmount > 0}
						<div class="bf-outcome-amount">{bookEventAmountToCurrencyString(lastBookWinAmount)}</div>
					{:else if lastRoundMeta?.result === 'bust'}
						<div class="bf-outcome-sub">Бутылка не встала — ставка сгорает.</div>
					{:else}
						<div class="bf-outcome-sub">Вы не забрали банк — выплаты в этом раунде нет.</div>
					{/if}
				</div>
			{/if}
		</section>

		<footer class="bf-footer">
			{#if roundWinInfo && !stepsDone}
				{#if landedAwaitingAck && postLandStep}
					<p class="bf-choice-hint">
						{#if roundWinInfo?.interactive}
							Заберите множитель или продолжите — оба варианта честные; следующий бросок снова 50/50.
						{:else}
							После приземления выберите действие (подсвечен вариант из сценария раунда):
						{/if}
					</p>
					<div class="bf-choice-row">
						<button
							type="button"
							class="bf-play bf-play-choice"
							class:bf-play-choice--accent={!!roundWinInfo?.interactive || postLandStep.phase === 'bank'}
							class:bf-play-choice--muted={!roundWinInfo?.interactive && postLandStep.phase !== 'bank'}
							onclick={onTakeBank}>
							{#if roundWinInfo?.interactive}
								Забрать ×{bottleTierMultiplier(landedChoiceTier).toFixed(2)}
							{:else if postLandStep.phase === 'bank'}
								Забрать ×{postLandStep.multiplier.toFixed(2)}
							{:else}
								Забрать
							{/if}
						</button>
						<button
							type="button"
							class="bf-play bf-play-choice"
							class:bf-play-choice--accent={!!roundWinInfo?.interactive || postLandStep.phase === 'continue'}
							class:bf-play-choice--muted={!roundWinInfo?.interactive && postLandStep.phase !== 'continue'}
							onclick={onContinuePlay}>
							Продолжить играть
						</button>
					</div>
					{#if landChoiceNudge}
						<p class="bf-choice-nudge">{landChoiceNudge}</p>
					{/if}
				{:else}
					<button type="button" class="bf-play bf-play-round" onclick={() => onPrimaryRoundAction()}>
						{primaryLabel}
					</button>
				{/if}
			{:else}
				<button
					type="button"
					class="bf-play"
					disabled={inRound}
					onclick={playRound}>
					{lastRoundMeta ? 'Сыграть снова' : 'Играть'}
				</button>
			{/if}
		</footer>
	</div>
</div>

<Modals>
	{#snippet version()}
		<GameVersion version="0.0.0" />
	{/snippet}
</Modals>
