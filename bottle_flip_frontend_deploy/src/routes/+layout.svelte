<script lang="ts">
	import { type Snippet } from 'svelte';
	import { browser } from '$app/environment';
	import { GlobalStyle } from 'components-ui-html';
	import { Authenticate, LoaderStakeEngine, LoaderExample, LoadI18n } from 'components-shared';
	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { installLocalRgsMock } from '../game/localRgsMock';

	import messagesMap from '../i18n/messagesMap';

	type Props = { children: Snippet };

	const props: Props = $props();

	let showYourLoader = $state(false);

	const loaderUrlStakeEngine = new URL('../../stake-engine-loader.gif', import.meta.url).href;
	const loaderUrl = new URL('../../loader.gif', import.meta.url).href;

	setContext();

	if (browser) {
		/** RGS URL: default `lang=en` when missing (Stake lists `lang` in URL structure). */
		const url = new URL(window.location.href);
		if (!url.searchParams.has('lang') || url.searchParams.get('lang') === '') {
			url.searchParams.set('lang', 'en');
			history.replaceState(null, '', url.toString());
			document.documentElement.lang = 'en';
		}

		const q = new URLSearchParams(window.location.search);
		// Disable local scenario/mock by default; enable only with explicit `?local_rgs=1`.
		if (q.get('local_rgs') === '1' && !q.get('rgs_url') && q.get('replay') !== 'true') {
			installLocalRgsMock();
		}
	}
</script>

<GlobalStyle>
	<Authenticate>
		<LoadI18n {messagesMap}>
			<Game />
		</LoadI18n>
	</Authenticate>
</GlobalStyle>

<LoaderStakeEngine src={loaderUrlStakeEngine} oncomplete={() => (showYourLoader = true)} />

{#if showYourLoader}
	<LoaderExample src={loaderUrl} />
	<!-- '/loader.gif' is served from static folder of sveltekit -->
	<!-- File location: apps/scatter/static/loader.gif -->
{/if}

{@render props.children()}
