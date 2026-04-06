/**
 * Scales .bf-game to fit in the viewport (contain). Wrapper stays full width.
 * Simpler version — avoids touching many ancestors / root flex (can break Stake iframe / timeouts).
 */
(function () {
	var scheduled = false;
	var t = null;

	function fit() {
		var shell = document.querySelector('.bf-shell');
		var game = document.querySelector('.bf-game');
		if (!shell || !game) return;

		var wrap = shell.querySelector('.bf-scale-wrap');
		if (!wrap) {
			wrap = document.createElement('div');
			wrap.className = 'bf-scale-wrap';
			game.parentNode.insertBefore(wrap, game);
			wrap.appendChild(game);
		}

		var pad = 10;
		shell.style.boxSizing = 'border-box';
		shell.style.width = '100%';
		shell.style.maxWidth = '100%';
		shell.style.display = 'flex';
		shell.style.flexDirection = 'column';
		shell.style.alignItems = 'stretch';
		shell.style.justifyContent = 'center';
		shell.style.minHeight = '100vh';
		shell.style.minHeight = '100dvh';
		shell.style.height = '100vh';
		shell.style.height = '100dvh';
		shell.style.maxHeight = '100vh';
		shell.style.maxHeight = '100dvh';
		shell.style.overflow = 'hidden';
		shell.style.setProperty('padding-left', Math.max(4, pad * 0.4) + 'px');
		shell.style.setProperty('padding-right', Math.max(4, pad * 0.4) + 'px');
		shell.style.setProperty(
			'padding-top',
			'max(' + Math.max(4, pad * 0.4) + 'px, env(safe-area-inset-top, 0px))',
		);
		shell.style.setProperty(
			'padding-bottom',
			'max(' + Math.max(4, pad * 0.4) + 'px, env(safe-area-inset-bottom, 0px))',
		);

		wrap.style.width = '100%';
		wrap.style.maxWidth = '100%';
		wrap.style.boxSizing = 'border-box';
		wrap.style.marginLeft = '0';
		wrap.style.marginRight = '0';
		wrap.style.overflow = 'hidden';
		wrap.style.position = 'relative';
		wrap.style.flexShrink = '0';

		game.style.transform = 'none';
		game.style.width = '100%';
		game.style.maxWidth = '100%';
		game.style.marginLeft = 'auto';
		game.style.marginRight = 'auto';
		game.style.boxSizing = 'border-box';

		void game.offsetWidth;

		var w = game.offsetWidth;
		var h = game.offsetHeight;
		if (w < 64 || h < 32) {
			return;
		}

		var vw = window.innerWidth - pad * 2;
		var vh = window.innerHeight - pad * 2;
		if (vw < 1 || vh < 1) return;

		var sRaw = Math.min(vw / w, vh / h);
		var sMax = 2.25;
		var s = Math.min(sMax, sRaw);
		game.style.transformOrigin = 'top center';
		game.style.transform = 'scale(' + s + ')';
		wrap.style.height = Math.ceil(h * s) + 'px';

		document.documentElement.style.height = '100%';
		document.documentElement.style.overflow = 'hidden';
		document.body.style.overflow = 'hidden';
		document.body.style.minHeight = '100vh';
		document.body.style.minHeight = '100dvh';
		document.body.style.margin = '0';
		var root = document.body.firstElementChild;
		if (root && root !== shell) {
			root.style.minHeight = '100%';
			root.style.height = '100%';
			root.style.width = '100%';
			root.style.overflow = 'hidden';
		}
	}

	function scheduleFit() {
		if (scheduled) return;
		scheduled = true;
		requestAnimationFrame(function () {
			scheduled = false;
			fit();
		});
	}

	function debouncedFit() {
		if (t) clearTimeout(t);
		t = setTimeout(function () {
			scheduleFit();
		}, 80);
	}

	function start() {
		if (!document.querySelector('.bf-game')) {
			requestAnimationFrame(start);
			return;
		}
		scheduleFit();
		window.addEventListener('resize', debouncedFit);
		window.addEventListener('orientationchange', function () {
			setTimeout(scheduleFit, 250);
		});
		var game = document.querySelector('.bf-game');
		if (game && typeof ResizeObserver !== 'undefined') {
			var ro = new ResizeObserver(scheduleFit);
			ro.observe(game);
		}
		[50, 150, 400, 1000, 2000].forEach(function (ms) {
			setTimeout(scheduleFit, ms);
		});
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}
})();
