<script lang="ts">
	import './app.css';

	import { browser } from '$app/environment';
	import { Modals, GameVersion } from 'components-ui-html';
	import { PUBLIC_CHROMATIC } from 'envs';
	import { stateBet, stateBetDerived, stateConfig, stateI18n, stateModal } from 'state-shared';
	import { bookEventAmountToBetAmountMultiplier, bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForTimeout } from 'utils-shared/wait';

	import BottleSvg from './BottleSvg.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import { getContext } from '../game/context';
	import { interactiveRoundBridge } from '../game/interactiveRoundBridge';
	import type { BookEventBottleWinInfo, BookEventFinalWin, BottleStep } from '../game/typesBookEvent';
	import { bottleLadderTicks, bottleTierMultiplier, BOTTLE_K_MAX } from '../game/tierLadder';

	const context = getContext();
	const tr = context.i18nDerived;

	/** Same pattern as apps/lines: `LoadI18n` owns catalog; subscribe for UI refresh. */
	let i18nTick = $state(0);
	$effect(() => {
		if (!browser) return;
		return stateI18n.i18n.on('change', () => {
			i18nTick++;
		});
	});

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

	function resolveInteractiveWinCents(info: BookEventBottleWinInfo): number {
		// Trust only explicit bank step produced by player flow in this session.
		for (let i = info.steps.length - 1; i >= 0; i--) {
			const s = info.steps[i];
			if (s && 'phase' in s && s.phase === 'bank') {
				return Math.max(0, Math.round(s.multiplier * 100));
			}
		}
		return 0;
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
		void i18nTick;
		if (!roundWinInfo || stepsDone || landedAwaitingAck) return '';
		if (roundWinInfo.interactive && stepPtr === roundWinInfo.steps.length) return tr.toss();
		const s = roundWinInfo.steps[stepPtr];
		if (!s) return '';
		if (isFlipStep(s)) return tr.toss();
		if (s.phase === 'continue') return tr.continuePlaying();
		return tr.takeMult(s.multiplier.toFixed(2));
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
				roundWinInfo.successStreak = countLandingsBefore(
					roundWinInfo.steps,
					roundWinInfo.steps.length,
				);
			}
			roundWinInfo.totalWin = resolveInteractiveWinCents(roundWinInfo);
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

	function normalizeIncomingWinInfo(data: BookEventBottleWinInfo): BookEventBottleWinInfo {
		if (!data.interactive) return data;
		// Interactive round is decided by player actions in UI.
		// Ignore prefilled outcome fields from incoming payload to avoid phantom wins.
		return {
			...data,
			result: 'bust',
			successStreak: 0,
			totalWin: 0,
			steps: [],
		};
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
		// In scripted/book rounds allow either button to continue playback.
		if (!cur) return;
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
		// In scripted/book rounds allow either button to continue playback.
		if (!cur) return;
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
			const normalized = normalizeIncomingWinInfo(data);
			roundWinInfo = normalized;
			stepPtr = 0;
			flipAnimating = false;
			landedAwaitingAck = false;
			landChoiceNudge = '';
			if (PUBLIC_CHROMATIC) void chromaticAutoplayBook(normalized);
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
		{#key i18nTick}
		<header class="bf-hud">
			<div class="bf-hud-block">
				<span class="bf-label">{tr.balanceLabel()}</span>
				<span class="bf-value">{money(stateBet.balanceAmount)}</span>
			</div>
			<div class="bf-hud-block">
				<span class="bf-label">{tr.betLabel()}</span>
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
						title={tr.menuBetTitle()}
						aria-label={tr.betMenuAria()}>☰</button>
				</div>
			</div>
			<div class="bf-hud-tools">
				<div class="bf-turbo-wrap">
					<span class="bf-label bf-turbo-label">{tr.turboLabel()}</span>
					<button
						type="button"
						class="bf-turbo-switch"
						class:bf-turbo-switch--on={stateBet.isTurbo}
						onclick={toggleTurbo}
						role="switch"
						aria-checked={stateBet.isTurbo}
						aria-label={tr.turboAria()}></button>
				</div>
				<button
					type="button"
					class="bf-icon-btn bf-icon-btn--symbol"
					onclick={openSettings}
					title={tr.settingsLabel()}
					aria-label={tr.settingsAria()}>⚙</button>
			</div>
		</header>

		<section class="bf-stage">
			<p class="bf-hint bf-hint--top">
				{tr.bottleRulesHint(BOTTLE_K_MAX)}
			</p>

			<div class="bf-ladder" aria-label={tr.ladderAria()}>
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
					<span class="bf-ladder-more"
						>{tr.ladderMoreSuffix(
							bottleLadderTicks(BOTTLE_K_MAX).at(-1)?.mult.toFixed(0) ?? '',
						)}</span>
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
						<span class="bf-tag bf-tag--ghost">{tr.tagInRound()}</span>
					{:else}
						<span class="bf-tag" data-result={roundWinInfo.result}>
							{roundWinInfo.result === 'bust'
								? tr.resultBust()
								: roundWinInfo.result === 'cashed'
									? tr.resultCashed()
									: tr.resultCap()}
						</span>
					{/if}
					<span class="bf-streak">{tr.streakWins(activeTier)}</span>
					<span class="bf-win"
						>{tr.roundMult(
							bookEventAmountToBetAmountMultiplier(roundWinInfo.totalWin).toFixed(2),
						)}</span>
				{:else if lastRoundMeta}
					<span class="bf-tag" data-result={lastRoundMeta.result}>
						{lastRoundMeta.result === 'bust'
							? tr.resultBust()
							: lastRoundMeta.result === 'cashed'
								? tr.resultCashed()
								: tr.resultCap()}
					</span>
					<span class="bf-streak">{tr.bestStreak(lastRoundMeta.successStreak)}</span>
				{:else}
					<span class="bf-tag bf-tag--ghost">{tr.ready()}</span>
				{/if}
			</div>

			{#if lastRoundMeta && !roundWinInfo}
				<div class="bf-outcome" data-win={lastBookWinAmount > 0}>
					<div class="bf-outcome-title">{lastBookWinAmount > 0 ? tr.outcomeWin() : tr.outcomeLose()}</div>
					{#if lastBookWinAmount > 0}
						<div class="bf-outcome-amount">{bookEventAmountToCurrencyString(lastBookWinAmount)}</div>
					{:else if lastRoundMeta?.result === 'bust'}
						<div class="bf-outcome-sub">{tr.outcomeBust()}</div>
					{:else}
						<div class="bf-outcome-sub">{tr.outcomeNoBank()}</div>
					{/if}
				</div>
			{/if}
		</section>

		<footer class="bf-footer">
			{#if roundWinInfo && !stepsDone}
				{#if landedAwaitingAck && postLandStep}
					<p class="bf-choice-hint">
						{#if roundWinInfo?.interactive}
							{tr.choiceHintInteractive()}
						{:else}
							{tr.choiceHintBook()}
						{/if}
					</p>
					<div class="bf-choice-row">
						<button
							type="button"
							class="bf-play bf-play-choice"
							onclick={onTakeBank}>
							{#if roundWinInfo?.interactive}
								{tr.takeMult(bottleTierMultiplier(landedChoiceTier).toFixed(2))}
							{:else if postLandStep.phase === 'bank'}
								{tr.takeMult(postLandStep.multiplier.toFixed(2))}
							{:else}
								{tr.takePlain()}
							{/if}
						</button>
						<button
							type="button"
							class="bf-play bf-play-choice"
							onclick={onContinuePlay}>
							{tr.continuePlaying()}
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
					{lastRoundMeta ? tr.playAgain() : tr.play()}
				</button>
			{/if}
		</footer>
		{/key}
	</div>
</div>

<Modals>
	{#snippet version()}
		<GameVersion version="0.0.0" />
	{/snippet}
</Modals>
