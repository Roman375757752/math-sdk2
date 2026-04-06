<script lang="ts">
	type Pose = 'idle' | 'air' | 'landed' | 'fail';

	type Props = {
		pose: Pose;
		/** Анимация броска */
		tossing?: boolean;
		/** Исход текущего броска (после подъёма и двух оборотов — успех или вылет) */
		tossLand?: boolean;
	};

	const props: Props = $props();
</script>

<!-- Вертикальная бутылка: стоит → в полёте наклонена → приземлилась с подсветкой → вылет лежит -->
<svg
	class="bf-bottle-svg-inner"
	viewBox="0 0 120 260"
	fill="none"
	xmlns="http://www.w3.org/2000/svg"
	aria-hidden="true">
	<defs>
		<linearGradient id="bf-bottle-body" x1="0%" y1="0%" x2="100%" y2="0%">
			<stop offset="0%" stop-color="hsl(210 30% 34%)" />
			<stop offset="45%" stop-color="hsl(205 24% 46%)" />
			<stop offset="100%" stop-color="hsl(215 22% 30%)" />
		</linearGradient>
		<linearGradient id="bf-bottle-glow" x1="50%" y1="0%" x2="50%" y2="100%">
			<stop offset="0%" stop-color="hsl(180 100% 52%)" stop-opacity="0.45" />
			<stop offset="100%" stop-color="hsl(180 90% 38%)" stop-opacity="0" />
		</linearGradient>
	</defs>

	{#if props.pose === 'landed'}
		<ellipse cx="60" cy="248" rx="38" ry="8" fill="url(#bf-bottle-glow)" />
	{/if}

	<g
		class="bf-bottle-rot"
		class:bf-bottle-rot--toss-win={props.tossing && props.tossLand !== false}
		class:bf-bottle-rot--toss-fail={props.tossing && props.tossLand === false}
		data-pose={props.pose}>
		<rect
			x="44"
			y="10"
			width="32"
			height="22"
			rx="5"
			fill="hsl(215 20% 22%)"
			stroke="hsl(180 80% 46%)"
			stroke-width="2" />
		<rect
			x="48"
			y="32"
			width="24"
			height="36"
			rx="4"
			fill="hsl(210 26% 28%)"
			stroke="hsl(180 72% 40%)"
			stroke-width="2" />
		<rect
			x="26"
			y="68"
			width="68"
			height="168"
			rx="20"
			fill="url(#bf-bottle-body)"
			stroke="hsl(180 90% 50%)"
			stroke-width="2.5" />
		<rect x="40" y="92" width="28" height="72" rx="6" fill="hsl(200 45% 96% / 0.1)" />
	</g>
</svg>
